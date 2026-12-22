export interface UploadOptions {
  folder: string;
  fileName: string;
  mimeType?: string;
}

export interface UploadResult {
  url: string;
  fileId: string;
}

export interface FileDetails extends UploadResult {
  filePath: string;
  size: number;
}

export interface IStorageProvider {
  upload(fileBuffer: Buffer, options: UploadOptions): Promise<UploadResult>;
  delete(fileId: string): Promise<void>;
  details(fileId: string): Promise<FileDetails | null>;
  signClientUpload(folder: string): { token: string; expire: number; signature: string; publicKey: string; folder: string } | null;
}
