import type { PlanLimits, PlanName, Role } from '../plans';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  plan: PlanName;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface MeResponse {
  user: User;
  limits: PlanLimits;
  usage: { experiences: number };
}
