import type { LimitOverrides, PlanLimits, PlanName, Role } from '../plans';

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
  usage: Usage;
}

export interface Usage {
  experiences: number;
  /** YYYY-MM the scan and byte counters belong to */
  month: string;
  scans: number;
  bytes: number;
}

/** A row in the admin user table. */
export interface AdminUser extends User {
  banned: boolean;
  overrides: LimitOverrides;
  limits: PlanLimits;
  usage: Usage;
  createdAt: string;
}

export interface AdminUserPatch {
  name?: string;
  role?: Role;
  plan?: PlanName;
  banned?: boolean;
  /** null clears an override back to the plan default */
  limits?: { [K in keyof LimitOverrides]?: number | null };
  resetUsage?: boolean;
}
