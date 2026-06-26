import mongoose, { Schema, type Document } from 'mongoose';
import slugify from 'slugify';

export interface IExperience extends Document {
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
  createdAt: Date;
  updatedAt: Date;
}

const experienceSchema = new Schema<IExperience>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    targetImageUrl: { type: String, required: true },
    targetImageFileId: { type: String, required: true },
    trackingFileUrl: { type: String, required: true },
    trackingFileFileId: { type: String, required: true },
    modelFileUrl: { type: String, required: true },
    modelFileFileId: { type: String, required: true },
    thumbnailUrl: { type: String, default: '' },
    thumbnailFileId: { type: String, default: '' },
    scale: { type: Number, default: 1 },
    rotationX: { type: Number, default: 0 },
    rotationY: { type: Number, default: 0 },
    rotationZ: { type: Number, default: 0 },
    positionX: { type: Number, default: 0 },
    positionY: { type: Number, default: 0 },
    positionZ: { type: Number, default: 0 },
    defaultAnimation: { type: String, default: '' },
    loopAnimation: { type: Boolean, default: true },
    published: { type: Boolean, default: false },
    detectionCount: { type: Number, default: 0 },
    totalDetectionTime: { type: Number, default: 0 },
  },
  { timestamps: true },
);

experienceSchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, { lower: true, strict: true }) + '-' + Date.now().toString(36);
  }
  next();
});

export const ExperienceModel = mongoose.model<IExperience>('Experience', experienceSchema);
