import apiClient from './client';
import type { ApiResponse, FileKind, UploadSignature } from '@shared/types';

/**
 * Uploads one file straight from the browser to ImageKit (no 4.5 MB serverless body limit),
 * using short-lived auth signed by the API. Resolves to the ImageKit fileId.
 */
export async function uploadToImageKit(kind: FileKind, file: Blob, fileName: string, onProgress?: (pct: number) => void): Promise<string> {
  const { data } = await apiClient.post<ApiResponse<UploadSignature>>('/uploads/sign', { kind, size: file.size });
  const sig = data.data;
  const form = new FormData();
  form.append('file', file, fileName);
  form.append('fileName', fileName);
  form.append('folder', sig.folder);
  form.append('publicKey', sig.publicKey);
  form.append('signature', sig.signature);
  form.append('expire', String(sig.expire));
  form.append('token', sig.token);
  form.append('useUniqueFileName', 'true');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://upload.imagekit.io/api/v1/files/upload');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let res: { fileId?: string; message?: string } = {};
      try { res = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && res.fileId) resolve(res.fileId);
      else reject(new Error(res.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading'));
    xhr.send(form);
  });
}
