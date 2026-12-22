import { env } from '../config/env.js';
import type { IStorageProvider, UploadOptions, UploadResult } from './storage.interface.js';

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
}
