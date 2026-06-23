import client from './client';

export interface Document {
  id: string;
  title: string;
  workspace_id: string;
  parent_id: string | null;
  is_folder: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export const documentsApi = {
  list: (workspaceId: string) =>
    client.get<Document[]>('/documents/', { params: { workspace_id: workspaceId } }),
  create: (data: { title: string; workspace_id: string; parent_id?: string; is_folder?: boolean }) =>
    client.post<Document>('/documents/', data),
  get: (id: string) => client.get<Document>(`/documents/${id}`),
  update: (id: string, data: { title?: string; is_folder?: boolean }) =>
    client.put<Document>(`/documents/${id}`, data),
  delete: (id: string) => client.delete(`/documents/${id}`),
};
