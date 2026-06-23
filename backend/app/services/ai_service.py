"""
DeepSeek API 封装 — 零外部依赖，纯标准库实现
支持流式 (SSE) 和非流式调用
"""
import json
import http.client
import ssl
from typing import Generator
from urllib.parse import urlparse
from ..config import settings


class AIService:
    def __init__(self):
        self.base_url = settings.DEEPSEEK_BASE_URL.rstrip("/")
        self.api_key = settings.DEEPSEEK_API_KEY
        self.model = settings.DEEPSEEK_MODEL
        self.timeout = settings.DEEPSEEK_TIMEOUT

    @property
    def _parsed(self):
        return urlparse(self.base_url)

    def chat_stream(
        self,
        messages: list,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> Generator[str, None, None]:
        """流式调用 DeepSeek API，逐 token 产出（同步生成器，适配 FastAPI StreamingResponse）"""
        body = json.dumps({
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        })

        try:
            conn = self._connect()
            conn.request(
                "POST",
                "/v1/chat/completions",
                body=body,
                headers=self._headers(accept="text/event-stream"),
            )
            resp = conn.getresponse()

            if resp.status != 200:
                err_body = resp.read().decode()
                yield f"[AI错误: {resp.status}] {err_body[:200]}"
                return

            # Read SSE line by line
            buffer = b""
            while True:
                chunk = resp.read(4096)
                if not chunk:
                    break
                buffer += chunk
                while b"\n" in buffer:
                    line_bytes, buffer = buffer.split(b"\n", 1)
                    line = line_bytes.decode("utf-8", errors="ignore").strip()
                    if not line or line.startswith(":"):
                        continue
                    if line.startswith("data: "):
                        data_str = line[6:]
                        if data_str.strip() == "[DONE]":
                            return
                        try:
                            data = json.loads(data_str)
                            content = (
                                data.get("choices", [{}])[0]
                                .get("delta", {})
                                .get("content", "")
                            )
                            if content:
                                yield content
                        except json.JSONDecodeError:
                            continue
        except Exception as e:
            yield f"[AI错误] {str(e)}"

    def chat_complete(
        self,
        messages: list,
        temperature: float = 0.7,
        max_tokens: int = 1024,
    ) -> str:
        """非流式调用 DeepSeek API"""
        body = json.dumps({
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": False,
        })

        try:
            conn = self._connect()
            conn.request(
                "POST",
                "/v1/chat/completions",
                body=body,
                headers=self._headers(),
            )
            resp = conn.getresponse()
            data = json.loads(resp.read().decode())

            if "choices" in data:
                return data["choices"][0]["message"]["content"]
            error_msg = data.get("error", {}).get("message", str(data))
            return f"[AI错误] {error_msg}"
        except Exception as e:
            return f"[AI错误] {str(e)}"

    def _connect(self):
        parsed = self._parsed
        if parsed.scheme == "https":
            ctx = ssl.create_default_context()
            return http.client.HTTPSConnection(parsed.hostname, parsed.port or 443, timeout=self.timeout, context=ctx)
        else:
            return http.client.HTTPConnection(parsed.hostname, parsed.port or 80, timeout=self.timeout)

    def _headers(self, accept: str = "application/json"):
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Accept": accept,
        }
