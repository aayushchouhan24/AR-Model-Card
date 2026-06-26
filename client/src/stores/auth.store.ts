import { create } from 'zustand';
import * as authApi from '../api/auth.api';

interface AuthState {
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('ar-studio-token'),
  isAuthenticated: !!localStorage.getItem('ar-studio-token'),
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const result = await authApi.login(email, password);
      localStorage.setItem('ar-studio-token', result.token);
      set({ token: result.token, isAuthenticated: true, isLoading: false });
    } catch {
      set({ isLoading: false });
      throw new Error('Invalid credentials');
    }
  },

  logout: () => {
    localStorage.removeItem('ar-studio-token');
    set({ token: null, isAuthenticated: false });
  },

  checkAuth: () => {
    const token = localStorage.getItem('ar-studio-token');
    set({ token, isAuthenticated: !!token });
  },
}));
