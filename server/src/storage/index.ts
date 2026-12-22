import { ImageKitStorageProvider } from './imagekit.provider.js';
import type { IStorageProvider } from './storage.interface.js';

export type { IStorageProvider, UploadOptions, UploadResult } from './storage.interface.js';

let storageInstance: IStorageProvider | null = null;

export function getStorage(): IStorageProvider {
  if (!storageInstance) {
    storageInstance = new ImageKitStorageProvider();
  }
  return storageInstance;
}
