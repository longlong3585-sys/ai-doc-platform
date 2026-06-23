from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional, List
from ..services.ai_service import AIService
from ..core.dependencies import get_current_user
from ..models.user import User

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])
ai_service = AIService()


class AIContinueRequest(BaseModel):
    context: str
    max_tokens: int = 1024


class AIRewriteRequest(BaseModel):
    text: str
    style: str  # 润色/精简/扩写/正式/口语化
    max_tokens: int = 2048


class AITranslateRequest(BaseModel):
    text: str
    target_language: str  # 中文/英文/日文/韩文/法文
    max_tokens: int = 2048


class AIChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class AIChatRequest(BaseModel):
    messages: List[AIChatMessage]  # 完整对话历史
    context: str = ""              # 用户 @ 引用的具体 Block 内容
    document_info: str = ""        # 文档元信息（标题+结构摘要）
    workspace_context: str = ""    # 工作区其他文档概览
    max_tokens: int = 2048


STYLE_MAP = {
    "润色": "请润色以下文字，使其表达更流畅、更有文采。保持原意不变，只改进表达方式。",
    "精简": "请精简以下文字，去除冗余表达，保留核心信息。",
    "扩写": "请扩写以下文字，增加细节、论据和例证，丰富内容。",
    "正式": "请将以下文字改写为正式、专业的书面语风格。",
    "口语化": "请将以下文字改写为自然、口语化的表达方式。",
}


@router.post("/continue")
def ai_continue(
    request: AIContinueRequest,
    current_user: User = Depends(get_current_user),
):
    """AI 续写 — 流式返回"""
    system_prompt = (
        "你是一位专业的文档写作助手，擅长写出排版清晰、易读的中文文档。"
        "请根据已有内容自然流畅地续写。\n\n"
        "【重要格式要求】\n"
        "1. 使用纯文本写作，严禁使用 Markdown 表格、| 竖线分隔符、代码块等格式\n"
        "2. 段落之间用空行分隔，每个段落独立成段，不要堆砌长文本\n"
        "3. 如果有列表，用中文序号「一、二、三」或「1. 2. 3.」后跟空格\n"
        "4. 禁止使用 ## 、** 、| 、``` 等 Markdown 符号\n"
        "5. 用自然段落表达，让读者阅读舒适\n\n"
        "只输出续写内容，不要加任何额外说明。"
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"已有内容：\n---\n{request.context}\n---\n\n请续写："},
    ]

    generator = ai_service.chat_stream(messages, max_tokens=request.max_tokens)
    return StreamingResponse(generator, media_type="text/plain")


@router.post("/rewrite")
def ai_rewrite(
    request: AIRewriteRequest,
    current_user: User = Depends(get_current_user),
):
    """AI 改写 — 非流式返回"""
    instruction = STYLE_MAP.get(request.style, STYLE_MAP["润色"])
    system_prompt = f"{instruction}\n只输出改写后的文字，不要添加任何额外说明。"
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"原文：\n---\n{request.text}\n---\n\n改写后的文字："},
    ]
    result = ai_service.chat_complete(messages, max_tokens=request.max_tokens)
    return {"result": result}


@router.post("/chat")
def ai_chat(
    request: AIChatRequest,
    current_user: User = Depends(get_current_user),
):
    """AI 自由聊天 — 流式返回，支持多轮对话，自动感知当前文档和工作区"""

    # ===== 构建系统 Prompt：核心是让 AI 知道当前文档是什么 =====
    system_prompt = "你是一位专业的文档写作助手，嵌入在用户的文档编辑器中。"

    # 1. 文档身份信息
    if request.document_info:
        system_prompt += (
            f"\n\n=== 当前文档信息 ===\n"
            f"{request.document_info}\n\n"
            f"重要提示：你正在帮用户写作上述文档。你的回复风格、语气、格式必须与这份文档的类型和风格一致。"
            f"如果这是一份技术/项目文档，请不要写散文或抒情文字。如果这是一份商业文档，请保持专业正式。"
        )

    # 2. 工作区上下文
    if request.workspace_context:
        system_prompt += (
            f"\n\n=== 工作区其他文档 ===\n"
            f"{request.workspace_context}\n"
            f"（以上是同一工作区下的其他文档，供你了解项目全貌。用户可能引用这些文档的内容。）"
        )

    # 3. 用户 @ 引用的具体内容
    if request.context:
        system_prompt += f"\n\n=== 用户引用的段落内容 ===\n{request.context}"

    # 4. 能力与格式约束
    system_prompt += (
        "\n\n【你的能力】\n"
        "- 续写、改写、扩写文档内容，自动匹配当前文档的类型和风格\n"
        "- 根据用户指令创作新段落\n\n"
        "【格式要求】\n"
        "1. 使用纯文本，严禁 Markdown 表格、| 竖线、``` 代码块\n"
        "2. 段落用空行分隔，列表用「一、二、三」或「1. 2. 3.」\n"
        "3. 禁止 ## 、** 、| 、``` 等 Markdown 符号\n"
        "4. 输出内容直接可插入文档，不要加「好的」「以下是」等开场白"
    )

    full_messages = [{"role": "system", "content": system_prompt}]
    for m in request.messages:
        full_messages.append({"role": m.role, "content": m.content})

    generator = ai_service.chat_stream(full_messages, max_tokens=request.max_tokens)
    return StreamingResponse(generator, media_type="text/plain")


@router.post("/translate")
def ai_translate(
    request: AITranslateRequest,
    current_user: User = Depends(get_current_user),
):
    """AI 翻译 — 非流式返回"""
    system_prompt = (
        f"请将用户提供的文字翻译为{request.target_language}。"
        "只输出翻译结果，不要添加任何额外说明。"
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"原文：\n---\n{request.text}\n---\n\n翻译："},
    ]
    result = ai_service.chat_complete(messages, max_tokens=request.max_tokens)
    return {"result": result}
