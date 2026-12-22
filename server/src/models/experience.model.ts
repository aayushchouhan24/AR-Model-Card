import mongoose, { Schema, type Document, type Types } from 'mongoose';
import slugify from 'slugify';

export interface IExperience extends Document {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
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
  /** File sizes in bytes; a viewer open downloads target + tracking + model (bandwidth limit). */
  sizes: { target: number; tracking: number; model: number };
  createdAt: Date;
  updatedAt: Date;
}

const experienceSchema = new Schema<IExperience>(
  {
    // Not required at schema level: docs created before multi-tenancy get an owner in seedAdmin().
    owner: { type: Schema.Types.ObjectId, ref: 'User', index: true },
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
    // No default on purpose: legacy docs (missing) keep their raw scale.
    fit: { type: String, enum: ['auto', 'raw'] },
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
    viewCount: { type: Number, default: 0 },
    detectionCount: { type: Number, default: 0 },
    totalDetectionTime: { type: Number, default: 0 },
    sizes: { target: { type: Number, default: 0 }, tracking: { type: Number, default: 0 }, model: { type: Number, default: 0 } },
  },
  {
    timestamps: true,
    // fileIds are internal: never sent to clients
    toJSON: { transform: (_doc, ret: Record<string, unknown>) => {
      for (const k of ['targetImageFileId', 'trackingFileFileId', 'modelFileFileId', 'thumbnailFileId', '__v']) delete ret[k];
      return ret;
    } },
  },
);

experienceSchema.pre('save', function (next) {
  if (this.isNew) {
    this.slug = (slugify(this.name, { lower: true, strict: true }) || 'experience') + '-' + Date.now().toString(36);
  }
  next();
});

export const ExperienceModel = mongoose.model<IExperience>('Experience', experienceSchema);

// Per-day counters for the analytics chart.
const dailyStatSchema = new Schema({
  experience: { type: Schema.Types.ObjectId, ref: 'Experience', required: true },
  day: { type: String, required: true }, // YYYY-MM-DD (UTC)
  views: { type: Number, default: 0 },
  detections: { type: Number, default: 0 },
  trackedMs: { type: Number, default: 0 },
});
dailyStatSchema.index({ experience: 1, day: 1 }, { unique: true });

export const DailyStatModel = mongoose.model('DailyStat', dailyStatSchema);
