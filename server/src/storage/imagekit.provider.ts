import { randomUUID } from 'node:crypto';
import { signUpload } from '../lib/sign.js';
import { env } from '../config/env.js';
import type { FileDetails, IStorageProvider, UploadOptions, UploadResult } from './storage.interface.js';

// ImageKit REST API (no SDK): files land under /ar-studio/<folder>.
const auth = () => 'Basic ' + Buffer.from(env.IMAGEKIT_PRIVATE_KEY + ':').toString('base64');

export class ImageKitStorageProvider implements IStorageProvider {
  async upload(fileBuffer: Buffer, options: UploadOptions): Promise<UploadResult> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(fileBuffer)], { type: options.mimeType || 'application/octet-stream' }), options.fileName);
    form.append('fileName', options.fileName);
    form.append('folder', `/ar-studio/${options.folder}`);
    const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', headers: { Authorization: auth() }, body: form });
    const data = (await res.json()) as { url?: string; fileId?: string; message?: string };
    if (!res.ok || !data.url || !data.fileId) throw new Error(`ImageKit upload failed: ${data.message || res.status}`);
    return { url: data.url, fileId: data.fileId };
  }

  async delete(fileId: string): Promise<void> {
    const res = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, { method: 'DELETE', headers: { Authorization: auth() } });
    if (!res.ok && res.status !== 404) throw new Error(`ImageKit delete failed: ${res.status}`);
  }

  async details(fileId: string): Promise<FileDetails | null> {
    const res = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}/details`, { headers: { Authorization: auth() } });
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) throw new Error(`ImageKit details failed: ${res.status}`);
    const d = (await res.json()) as { fileId: string; url: string; filePath: string; size: number };
    return { fileId: d.fileId, url: d.url, filePath: d.filePath, size: d.size };
  }

  /** Short-lived auth for one direct browser upload into `folder`. */
  signClientUpload(folder: string) {
    if (!env.IMAGEKIT_PUBLIC_KEY) return null;
    const token = randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 10 * 60; // ImageKit wants < 1 hour
    return { token, expire, signature: signUpload(env.IMAGEKIT_PRIVATE_KEY, token, expire), publicKey: env.IMAGEKIT_PUBLIC_KEY, folder: `/ar-studio/${folder}` };
  }
}
