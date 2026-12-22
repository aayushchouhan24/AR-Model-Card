// Plan limits, shared by the API (enforced) and the client (shown + pre-checked).
export type Role = 'user' | 'admin';
export type PlanName = 'free' | 'pro' | 'unlimited';
export type FileKind = 'target' | 'tracking' | 'model' | 'thumbnail';

const MB = 1024 * 1024;

export interface PlanLimits {
  /** Experiences a user may own at once. */
  experiences: number;
  /** Viewer opens per calendar month (UTC), across all of the user's experiences. */
  scansPerMonth: number;
  /** Estimated bytes viewers download per month (tracking + model + target per open). */
  bandwidthPerMonth: number;
  bytes: Record<FileKind, number>;
}

export const PLANS: Record<PlanName, PlanLimits> = {
  free: { experiences: 1, scansPerMonth: 30, bandwidthPerMonth: 150 * MB, bytes: { target: 2 * MB, tracking: 5 * MB, model: 5 * MB, thumbnail: 1 * MB } },
  pro: { experiences: 10, scansPerMonth: 2000, bandwidthPerMonth: 5 * 1024 * MB, bytes: { target: 5 * MB, tracking: 10 * MB, model: 15 * MB, thumbnail: 1 * MB } },
  // ImageKit's free tier caps a single upload at 25 MB, so even admins stop there.
  unlimited: { experiences: 500, scansPerMonth: 1e9, bandwidthPerMonth: 1e15, bytes: { target: 10 * MB, tracking: 20 * MB, model: 25 * MB, thumbnail: 2 * MB } },
};

/** Per-user overrides an admin can set; a missing field falls back to the plan. */
export interface LimitOverrides {
  experiences?: number;
  scansPerMonth?: number;
  bandwidthPerMonth?: number;
}

/** Admins always get the unlimited plan; everyone else gets the plan stored on their account. */
export const planOf = (u: { role: Role; plan?: PlanName }): PlanName => (u.role === 'admin' ? 'unlimited' : u.plan ?? 'free');

export function limitsOf(u: { role: Role; plan?: PlanName; limits?: LimitOverrides }): PlanLimits {
  const base = PLANS[planOf(u)];
  if (u.role === 'admin') return base;
  const o = u.limits ?? {};
  return {
    ...base,
    experiences: o.experiences ?? base.experiences,
    scansPerMonth: o.scansPerMonth ?? base.scansPerMonth,
    bandwidthPerMonth: o.bandwidthPerMonth ?? base.bandwidthPerMonth,
  };
}

export const currentMonth = (d = new Date()) => d.toISOString().slice(0, 7);

/** Returns an error message, or null when the file fits the limits. */
export function checkFileSize(limits: PlanLimits, kind: FileKind, size: number): string | null {
  const max = limits.bytes[kind];
  if (!Number.isFinite(size) || size <= 0) return `Empty ${kind} file`;
  return size > max ? `${kind} file is ${(size / MB).toFixed(1)} MB; your plan allows ${max / MB} MB` : null;
}

/** Allowed file extensions per kind, checked on the stored path so a renamed upload cannot slip through. */
export const EXTENSIONS: Record<FileKind, string[]> = {
  target: ['png', 'jpg', 'jpeg', 'webp'],
  tracking: ['mind'],
  model: ['glb'],
  thumbnail: ['webp', 'png', 'jpg', 'jpeg'],
};

export const hasAllowedExtension = (kind: FileKind, path: string) =>
  EXTENSIONS[kind].includes(path.split('.').pop()?.toLowerCase() ?? '');

export const formatBytes = (n: number) => (n >= 1024 * MB ? `${(n / 1024 / MB).toFixed(1)} GB` : `${(n / MB).toFixed(n < 10 * MB ? 1 : 0)} MB`);
