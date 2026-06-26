export interface UploadOptions {
  folder: string;
  fileName: string;
  mimeType?: string;
}

export interface UploadResult {
  url: string;
  fileId: string;
}

export interface IStorageProvider {
  upload(fileBuffer: Buffer, options: UploadOptions): Promise<UploadResult>;
  delete(fileId: string): Promise<void>;
}
