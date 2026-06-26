import { ExperienceModel, type IExperience } from '../models/experience.model.js';
import { getStorage } from '../storage/index.js';

interface FileSet {
  targetImage?: Express.Multer.File;
  trackingFile?: Express.Multer.File;
  modelFile?: Express.Multer.File;
  thumbnail?: Express.Multer.File;
}

interface CreateInput {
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

async function uploadFile(file: Express.Multer.File, folder: string) {
  const storage = getStorage();
  return storage.upload(file.buffer, {
    folder,
    fileName: `${Date.now()}-${file.originalname}`,
    mimeType: file.mimetype,
  });
}

export async function createExperience(input: CreateInput, files: FileSet): Promise<IExperience> {
  if (!files.targetImage || !files.trackingFile || !files.modelFile) {
    throw new Error('targetImage, trackingFile, and modelFile are required');
  }

  const [targetResult, trackingResult, modelResult] = await Promise.all([
    uploadFile(files.targetImage, 'targets'),
    uploadFile(files.trackingFile, 'tracking'),
    uploadFile(files.modelFile, 'models'),
  ]);

  let thumbnailResult = { url: '', fileId: '' };
  if (files.thumbnail) {
    thumbnailResult = await uploadFile(files.thumbnail, 'thumbnails');
  }

  const experience = await ExperienceModel.create({
    name: input.name,
    targetImageUrl: targetResult.url,
    targetImageFileId: targetResult.fileId,
    trackingFileUrl: trackingResult.url,
    trackingFileFileId: trackingResult.fileId,
    modelFileUrl: modelResult.url,
    modelFileFileId: modelResult.fileId,
    thumbnailUrl: thumbnailResult.url,
    thumbnailFileId: thumbnailResult.fileId,
    scale: input.scale ?? 1,
    rotationX: input.rotationX ?? 0,
    rotationY: input.rotationY ?? 0,
    rotationZ: input.rotationZ ?? 0,
    positionX: input.positionX ?? 0,
    positionY: input.positionY ?? 0,
    positionZ: input.positionZ ?? 0,
    defaultAnimation: input.defaultAnimation ?? '',
    loopAnimation: input.loopAnimation ?? true,
    published: input.published ?? false,
  });

  return experience;
}

export async function getAllExperiences(publishedOnly = false): Promise<IExperience[]> {
  const filter = publishedOnly ? { published: true } : {};
  return ExperienceModel.find(filter).sort({ createdAt: -1 });
}

export async function getExperienceBySlug(slug: string): Promise<IExperience | null> {
  return ExperienceModel.findOne({ slug });
}

export async function getExperienceById(id: string): Promise<IExperience | null> {
  return ExperienceModel.findById(id);
}

export async function updateExperience(
  id: string,
  input: Partial<CreateInput>,
  files?: FileSet,
): Promise<IExperience | null> {
  const experience = await ExperienceModel.findById(id);
  if (!experience) return null;

  const storage = getStorage();

  if (files?.targetImage) {
    if (experience.targetImageFileId) {
      await storage.delete(experience.targetImageFileId).catch(() => {});
    }
    const result = await uploadFile(files.targetImage, 'targets');
    experience.targetImageUrl = result.url;
    experience.targetImageFileId = result.fileId;
  }

  if (files?.trackingFile) {
    if (experience.trackingFileFileId) {
      await storage.delete(experience.trackingFileFileId).catch(() => {});
    }
    const result = await uploadFile(files.trackingFile, 'tracking');
    experience.trackingFileUrl = result.url;
    experience.trackingFileFileId = result.fileId;
  }

  if (files?.modelFile) {
    if (experience.modelFileFileId) {
      await storage.delete(experience.modelFileFileId).catch(() => {});
    }
    const result = await uploadFile(files.modelFile, 'models');
    experience.modelFileUrl = result.url;
    experience.modelFileFileId = result.fileId;
  }

  if (files?.thumbnail) {
    if (experience.thumbnailFileId) {
      await storage.delete(experience.thumbnailFileId).catch(() => {});
    }
    const result = await uploadFile(files.thumbnail, 'thumbnails');
    experience.thumbnailUrl = result.url;
    experience.thumbnailFileId = result.fileId;
  }

  /* Apply scalar field updates */
  const scalarFields = [
    'name', 'scale', 'rotationX', 'rotationY', 'rotationZ',
    'positionX', 'positionY', 'positionZ', 'defaultAnimation',
    'loopAnimation', 'published',
  ] as const;

  for (const field of scalarFields) {
    if (input[field] !== undefined) {
      (experience as any)[field] = input[field];
    }
  }

  await experience.save();
  return experience;
}

export async function deleteExperience(id: string): Promise<boolean> {
  const experience = await ExperienceModel.findById(id);
  if (!experience) return false;

  const storage = getStorage();
  const fileIds = [
    experience.targetImageFileId,
    experience.trackingFileFileId,
    experience.modelFileFileId,
    experience.thumbnailFileId,
  ].filter(Boolean);

  await Promise.allSettled(fileIds.map((fid) => storage.delete(fid)));
  await ExperienceModel.findByIdAndDelete(id);

  return true;
}

export async function recordDetection(id: string, duration: number): Promise<void> {
  await ExperienceModel.findByIdAndUpdate(id, {
    $inc: { detectionCount: 1, totalDetectionTime: duration },
  });
}

export async function getStats(): Promise<{ totalExperiences: number; totalDetections: number; avgDetectionTime: number }> {
  const experiences = await ExperienceModel.find({});
  const totalDetections = experiences.reduce((sum, e) => sum + e.detectionCount, 0);
  const totalTime = experiences.reduce((sum, e) => sum + e.totalDetectionTime, 0);

  return {
    totalExperiences: experiences.length,
    totalDetections,
    avgDetectionTime: totalDetections > 0 ? totalTime / totalDetections : 0,
  };
}
