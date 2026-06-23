import client from './client';

export interface Block {
  id: string;
  document_id: string;
  parent_block_id: string | null;
  block_type: string;
  content: Record<string, unknown>;
  style: Record<string, unknown>;
  position: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export const blocksApi = {
  list: (documentId: string) =>
    client.get<Block[]>(`/blocks/documents/${documentId}`),
  create: (documentId: string, data: { block_type: string; content?: object }) =>
    client.post<Block>('/blocks/', data, { params: { document_id: documentId } }),
  update: (id: string, data: { content?: object; block_type?: string; version: number }) =>
    client.put<Block>(`/blocks/${id}`, data),
  delete: (id: string) => client.delete(`/blocks/${id}`),
  move: (id: string, newPosition: number) =>
    client.post<Block>(`/blocks/${id}/move`, { new_position: newPosition }),
};
