// Demo build: any email and password signs in (nothing leaves the browser).
import type { LoginResponse } from '@shared/types';

export async function login(email: string, _password: string): Promise<LoginResponse> {
  return { token: 'demo', admin: { id: 'demo', email: email || 'demo@ar.studio' } };
}
