// Plan limits, shared by the API (enforced) and the client (shown + pre-checked).
export type Role = 'user' | 'admin';
export type PlanName = 'free' | 'unlimited';
export type FileKind = 'target' | 'tracking' | 'model' | 'thumbnail';

const MB = 1024 * 1024;

export interface PlanLimits {
  experiences: number;
  bytes: Record<FileKind, number>;
}

export const PLANS: Record<PlanName, PlanLimits> = {
  free: { experiences: 3, bytes: { target: 5 * MB, tracking: 10 * MB, model: 15 * MB, thumbnail: 1 * MB } },
  // ImageKit's free tier caps a single upload at 25 MB, so even admins stop there.
  unlimited: { experiences: 500, bytes: { target: 10 * MB, tracking: 20 * MB, model: 25 * MB, thumbnail: 2 * MB } },
};

export const planFor = (role: Role): PlanName => (role === 'admin' ? 'unlimited' : 'free');

/** Returns an error message, or null when the file fits the plan. */
export function checkFileSize(plan: PlanName, kind: FileKind, size: number): string | null {
  const max = PLANS[plan].bytes[kind];
  if (!Number.isFinite(size) || size <= 0) return `Empty ${kind} file`;
  return size > max ? `${kind} file is ${(size / MB).toFixed(1)} MB; your plan allows ${max / MB} MB` : null;
}

export const canCreateExperience = (plan: PlanName, current: number) => current < PLANS[plan].experiences;
