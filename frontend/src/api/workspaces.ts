import client from './client';

export interface Workspace {
  id: string;
  name: string;
  type: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export const workspacesApi = {
  list: () => client.get<Workspace[]>('/workspaces/'),
  create: (name: string, type: string = 'private') =>
    client.post<Workspace>('/workspaces/', { name, type }),
  delete: (id: string) => client.delete(`/workspaces/${id}`),
};
