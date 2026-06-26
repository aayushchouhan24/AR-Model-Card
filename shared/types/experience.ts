export interface Experience {
  _id: string;
  name: string;
  slug: string;
  targetImageUrl: string;
  targetImageFileId: string;
  trackingFileUrl: string;
  trackingFileFileId: string;
  modelFileUrl: string;
  modelFileFileId: string;
  thumbnailUrl: string;
  thumbnailFileId: string;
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
  detectionCount: number;
  totalDetectionTime: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExperiencePayload {
  name: string;
  scale?: number;
  rotationX?: number;
  rotationY?: number;
  rotationZ?: number;
  positionX?: number;
  positionY?: number;
  positionZ?: number;
  defaultAnimation?: string;
  loopAnimation?: boolean;
  published?: boolean;
}

export interface UpdateExperiencePayload {
  name?: string;
  scale?: number;
  rotationX?: number;
  rotationY?: number;
  rotationZ?: number;
  positionX?: number;
  positionY?: number;
  positionZ?: number;
  defaultAnimation?: string;
  loopAnimation?: boolean;
  published?: boolean;
}

export interface ExperienceStats {
  detectionCount: number;
  averageDetectionTime: number;
}
