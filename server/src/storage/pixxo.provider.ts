import Pixxo from '@sarangkale66/pixxo-sdk-node';
import { env } from '../config/env.js';
import type { IStorageProvider, UploadOptions, UploadResult } from './storage.interface.js';

export class PixxoStorageProvider implements IStorageProvider {
  private client: InstanceType<typeof Pixxo>;
  private initialized = false;

  constructor() {
    this.client = new Pixxo({
      email: env.PIXXO_EMAIL,
      password: env.PIXXO_PASSWORD,
    });
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    /* Pixxo may require an explicit login/init call — attempt it if available */
    if (typeof (this.client as any).login === 'function') {
      await (this.client as any).login();
    }
    this.initialized = true;
  }

  async upload(fileBuffer: Buffer, options: UploadOptions): Promise<UploadResult> {
    await this.ensureInitialized();

    const uploadPayload: Record<string, unknown> = {
      file: fileBuffer,
      fileName: options.fileName,
      folder: options.folder,
    };

    if (options.mimeType) {
      uploadPayload.mimeType = options.mimeType;
    }

    /* The SDK likely exposes an upload method that returns url + fileId */
    const response = await (this.client as any).upload(uploadPayload);

    return {
      url: response.url ?? response.fileUrl ?? response.link ?? '',
      fileId: response.fileId ?? response.id ?? response._id ?? '',
    };
  }

  async delete(fileId: string): Promise<void> {
    await this.ensureInitialized();

    if (typeof (this.client as any).deleteFile === 'function') {
      await (this.client as any).deleteFile(fileId);
    } else if (typeof (this.client as any).delete === 'function') {
      await (this.client as any).delete(fileId);
    }
  }
}
