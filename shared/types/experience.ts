export interface Experience {
  _id: string;
  owner: string;
  name: string;
  slug: string;
  targetImageUrl: string;
  trackingFileUrl: string;
  modelFileUrl: string;
  thumbnailUrl: string;
  /** 'auto' = model is normalised to the target width before `scale` applies; missing = legacy raw scale. */
  fit?: 'auto' | 'raw';
  scale: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  positionX: number;
  positionY: number;
  positionZ: number;
  defaultAnimation: string;
  loopAnimation: boolean;
  published: boolean;
  viewCount: number;
  detectionCount: number;
  totalDetectionTime: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transform {
  scale: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  positionX: number;
  positionY: number;
  positionZ: number;
}

/** File references returned by ImageKit after a direct browser upload. The API reads the URL itself. */
export interface UploadedFiles {
  target?: string;
  tracking?: string;
  model?: string;
  thumbnail?: string;
}

export interface ExperiencePayload extends Partial<Transform> {
  name?: string;
  defaultAnimation?: string;
  loopAnimation?: boolean;
  published?: boolean;
  /** ImageKit fileIds */
  files?: UploadedFiles;
}

export interface DailyStat {
  day: string;
  views: number;
  detections: number;
  trackedMs: number;
}

export interface ExperienceAnalytics {
  views: number;
  detections: number;
  avgTrackedMs: number;
  daily: DailyStat[];
}

export interface ScanPack {
  packUrl: string | null;
  /** Aligned to target indices in the pack; null where an experience was removed since the last rebuild. */
  experiences: (Experience | null)[];
}

export interface UploadSignature {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  folder: string;
}
