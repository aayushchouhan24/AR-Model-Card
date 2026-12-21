// Demo build: no server. Experiences live in this browser's IndexedDB; uploaded files are stored as Blobs.
// A sample experience (MindAR's example card + model) is seeded on first visit.
import type { Experience } from '@shared/types';

const DB = 'ar-studio-demo', STORE = 'experiences';
const CDN = 'https://cdn.jsdelivr.net/gh/hiukim/mind-ar-js@1.2.5/examples/image-tracking/assets/card-example/';
const FILES = { targetImage: 'targetImageUrl', trackingFile: 'trackingFileUrl', modelFile: 'modelFileUrl', thumbnail: 'thumbnailUrl' } as const;
type Row = Experience & { blobs?: Partial<Record<keyof typeof FILES, Blob>> };

const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: '_id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const tx = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const store = (await db).transaction(STORE, mode).objectStore(STORE);
  return new Promise<T>((resolve, reject) => { const r = fn(store); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
};

const now = () => new Date().toISOString();
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'experience';
const sample = (): Row => ({
  _id: 'sample', name: 'Sample: MindAR card', slug: 'sample-card',
  targetImageUrl: CDN + 'card.png', targetImageFileId: '', trackingFileUrl: CDN + 'card.mind', trackingFileFileId: '',
  modelFileUrl: CDN + 'softmind/scene.gltf', modelFileFileId: '', thumbnailUrl: CDN + 'card.png', thumbnailFileId: '',
  scale: 0.005, rotationX: 0, rotationY: 0, rotationZ: 0, positionX: 0, positionY: 0, positionZ: 0.1,
  defaultAnimation: '', loopAnimation: true, published: true, detectionCount: 0, totalDetectionTime: 0, createdAt: now(), updatedAt: now(),
});

// one shared seed, so parallel first calls (list + stats) all see the sample
const seeded = (async () => {
  if (localStorage.getItem('ar-studio-demo-seeded')) return;
  const n = await tx<number>('readonly', (s) => s.count());
  if (!n) await tx('readwrite', (s) => s.put(sample()));
  localStorage.setItem('ar-studio-demo-seeded', '1');
})();
async function rows(): Promise<Row[]> {
  await seeded;
  const all = await tx<Row[]>('readonly', (s) => s.getAll() as IDBRequest<Row[]>);
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
// stored Blobs become object URLs, made once per blob
const urls = new WeakMap<Blob, string>();
const view = (r: Row): Experience => {
  const e: Experience = { ...r };
  delete (e as Row).blobs;
  for (const [k, field] of Object.entries(FILES)) {
    const b = r.blobs?.[k as keyof typeof FILES];
    if (b) { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); (e as unknown as Record<string, string>)[field] = urls.get(b)!; }
  }
  return e;
};
const find = async (id: string) => {
  await seeded;
  const r = await tx<Row | undefined>('readonly', (s) => s.get(id) as IDBRequest<Row | undefined>);
  if (!r) throw new Error('Experience not found');
  return r;
};
function apply(r: Row, fd: FormData) {
  for (const k of ['name'] as const) { const v = fd.get(k); if (typeof v === 'string') r[k] = v; }
  for (const k of ['scale', 'rotationX', 'rotationY', 'rotationZ', 'positionX', 'positionY', 'positionZ'] as const) { const v = fd.get(k); if (typeof v === 'string') r[k] = Number(v); }
  for (const k of ['loopAnimation', 'published'] as const) { const v = fd.get(k); if (typeof v === 'string') r[k] = v === 'true'; }
  const anim = fd.get('defaultAnimation'); if (typeof anim === 'string') r.defaultAnimation = anim;
  for (const k of Object.keys(FILES) as (keyof typeof FILES)[]) { const v = fd.get(k); if (v instanceof Blob) (r.blobs ||= {})[k] = v; }
  r.updatedAt = now();
  return r;
}

export async function getPublishedExperiences(): Promise<Experience[]> { return (await rows()).filter((r) => r.published).map(view); }
export async function getExperienceBySlug(slug: string): Promise<Experience> {
  const r = (await rows()).find((x) => x.slug === slug);
  if (!r) throw new Error('Experience not found');
  return view(r);
}
export async function recordDetection(id: string, duration: number): Promise<void> {
  const r = await find(id).catch(() => null);
  if (!r) return;
  r.detectionCount += 1; r.totalDetectionTime += duration;
  await tx('readwrite', (s) => s.put(r));
}

/* ── Admin ── */
export async function getAllExperiences(): Promise<Experience[]> { return (await rows()).map(view); }
export async function getExperienceById(id: string): Promise<Experience> { return view(await find(id)); }
export async function createExperience(formData: FormData): Promise<Experience> {
  const name = String(formData.get('name') || 'Untitled');
  const r = apply({ ...sample(), _id: crypto.randomUUID(), slug: slugify(name) + '-' + Date.now().toString(36), published: false, createdAt: now(), blobs: {} }, formData);
  await tx('readwrite', (s) => s.put(r));
  return view(r);
}
export async function updateExperience(id: string, formData: FormData): Promise<Experience> {
  const r = apply(await find(id), formData);
  await tx('readwrite', (s) => s.put(r));
  return view(r);
}
export async function deleteExperience(id: string): Promise<void> { await tx('readwrite', (s) => s.delete(id)); }
export async function getStats(): Promise<{ totalExperiences: number; totalDetections: number; avgDetectionTime: number }> {
  const all = await rows();
  const det = all.reduce((n, r) => n + r.detectionCount, 0), time = all.reduce((n, r) => n + r.totalDetectionTime, 0);
  return { totalExperiences: all.length, totalDetections: det, avgDetectionTime: det ? time / det : 0 };
}
