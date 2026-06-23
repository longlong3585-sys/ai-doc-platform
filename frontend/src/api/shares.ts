import client from './client';

export interface ShareLink {
  id: string;
  document_id: string;
  token: string;
  permission_level: 'viewer' | 'editor';
  expires_at: string | null;
  access_count: number;
  last_accessed_at: string | null;
  created_at: string;
}

export interface CreateShareData {
  permission_level: 'viewer' | 'editor';
  password?: string;
  expires_at?: string;
}

export const sharesApi = {
  list: (documentId: string) =>
    client.get<ShareLink[]>(`/documents/${documentId}/shares/`),

  create: (documentId: string, data: CreateShareData) =>
    client.post<ShareLink>(`/documents/${documentId}/shares/`, data),

  delete: (documentId: string, shareId: string) =>
    client.delete(`/documents/${documentId}/shares/${shareId}`),
};
