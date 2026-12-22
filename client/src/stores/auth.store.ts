import { create } from 'zustand';
import type { MeResponse, User } from '@shared/types';
import * as authApi from '../api/auth.api';
import { TOKEN_KEY } from '../api/client';

interface AuthState {
  token: string | null;
  user: User | null;
  me: MeResponse | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  me: null,

  login: async (email, password) => {
    const { token, user } = await authApi.login(email, password);
    localStorage.setItem(TOKEN_KEY, token);
    set({ token, user });
  },

  signup: async (email, password, name) => {
    const { token, user } = await authApi.signup(email, password, name);
    localStorage.setItem(TOKEN_KEY, token);
    set({ token, user });
  },

  refresh: async () => {
    try {
      const me = await authApi.me();
      set({ me, user: me.user });
    } catch {
      set({ token: localStorage.getItem(TOKEN_KEY) });
    }
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    set({ token: null, user: null, me: null });
  },
}));
