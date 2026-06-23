import { create } from 'zustand';
import { authApi } from '../api/auth';

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('access_token'),
  refreshToken: localStorage.getItem('refresh_token'),
  isAuthenticated: !!localStorage.getItem('access_token'),
  isAdmin: localStorage.getItem('is_admin') === 'true',
  isLoading: false,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await authApi.login(email, password);
      const { access_token, refresh_token, is_admin } = res.data;
      localStorage.setItem('access_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('is_admin', String(is_admin || false));
      set({ token: access_token, refreshToken: refresh_token, isAuthenticated: true, isAdmin: !!is_admin, isLoading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      set({ error: msg, isLoading: false });
      throw err;
    }
  },

  register: async (email, password, name) => {
    set({ isLoading: true, error: null });
    try {
      await authApi.register(email, password, name);
      // 注册成功后自动登录
      const res = await authApi.login(email, password);
      const { access_token, refresh_token, is_admin } = res.data;
      localStorage.setItem('access_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('is_admin', String(is_admin || false));
      set({ token: access_token, refreshToken: refresh_token, isAuthenticated: true, isAdmin: !!is_admin, isLoading: false });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      set({ error: msg, isLoading: false });
      throw err;
    }
  },

  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('is_admin');
    set({ token: null, refreshToken: null, isAuthenticated: false, isAdmin: false });
  },

  clearError: () => set({ error: null }),
}));
