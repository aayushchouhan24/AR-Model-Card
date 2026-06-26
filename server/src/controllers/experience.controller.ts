import type { Request, Response } from 'express';
import * as experienceService from '../services/experience.service.js';

type Files = { [fieldname: string]: Express.Multer.File[] };

function param(req: Request, name: string): string {
  const val = req.params[name];
  return Array.isArray(val) ? val[0] : val;
}

function extractFiles(req: Request) {
  const files = (req.files as Files) ?? {};
  return {
    targetImage: files.targetImage?.[0],
    trackingFile: files.trackingFile?.[0],
    modelFile: files.modelFile?.[0],
    thumbnail: files.thumbnail?.[0],
  };
}

function parseBody(body: Record<string, unknown>) {
  return {
    name: body.name as string,
    scale: body.scale !== undefined ? Number(body.scale) : undefined,
    rotationX: body.rotationX !== undefined ? Number(body.rotationX) : undefined,
    rotationY: body.rotationY !== undefined ? Number(body.rotationY) : undefined,
    rotationZ: body.rotationZ !== undefined ? Number(body.rotationZ) : undefined,
    positionX: body.positionX !== undefined ? Number(body.positionX) : undefined,
    positionY: body.positionY !== undefined ? Number(body.positionY) : undefined,
    positionZ: body.positionZ !== undefined ? Number(body.positionZ) : undefined,
    defaultAnimation: body.defaultAnimation as string | undefined,
    loopAnimation: body.loopAnimation === 'true' || body.loopAnimation === true ? true : body.loopAnimation === 'false' ? false : undefined,
    published: body.published === 'true' || body.published === true ? true : body.published === 'false' ? false : undefined,
  };
}

/* ── Public ── */

export async function getPublishedExperiences(_req: Request, res: Response): Promise<void> {
  try {
    const experiences = await experienceService.getAllExperiences(true);
    res.json({ success: true, data: experiences });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch experiences';
    res.status(500).json({ success: false, message });
  }
}

export async function getExperienceBySlug(req: Request, res: Response): Promise<void> {
  try {
    const experience = await experienceService.getExperienceBySlug(param(req, 'slug'));
    if (!experience) {
      res.status(404).json({ success: false, message: 'Experience not found' });
      return;
    }
    res.json({ success: true, data: experience });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch experience';
    res.status(500).json({ success: false, message });
  }
}

export async function recordDetection(req: Request, res: Response): Promise<void> {
  try {
    const { duration } = req.body;
    await experienceService.recordDetection(param(req, 'id'), Number(duration) || 0);
    res.json({ success: true, data: null, message: 'Detection recorded' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to record detection';
    res.status(500).json({ success: false, message });
  }
}

/* ── Admin ── */

export async function getAllExperiences(_req: Request, res: Response): Promise<void> {
  try {
    const experiences = await experienceService.getAllExperiences(false);
    res.json({ success: true, data: experiences });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch experiences';
    res.status(500).json({ success: false, message });
  }
}

export async function getExperienceById(req: Request, res: Response): Promise<void> {
  try {
    const experience = await experienceService.getExperienceById(param(req, 'id'));
    if (!experience) {
      res.status(404).json({ success: false, message: 'Experience not found' });
      return;
    }
    res.json({ success: true, data: experience });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch experience';
    res.status(500).json({ success: false, message });
  }
}

export async function createExperience(req: Request, res: Response): Promise<void> {
  try {
    const input = parseBody(req.body);
    if (!input.name) {
      res.status(400).json({ success: false, message: 'Name is required' });
      return;
    }

    const files = extractFiles(req);
    const experience = await experienceService.createExperience(input, files);
    res.status(201).json({ success: true, data: experience });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create experience';
    res.status(500).json({ success: false, message });
  }
}

export async function updateExperience(req: Request, res: Response): Promise<void> {
  try {
    const input = parseBody(req.body);
    const files = extractFiles(req);
    const experience = await experienceService.updateExperience(param(req, 'id'), input, files);

    if (!experience) {
      res.status(404).json({ success: false, message: 'Experience not found' });
      return;
    }

    res.json({ success: true, data: experience });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update experience';
    res.status(500).json({ success: false, message });
  }
}

export async function deleteExperience(req: Request, res: Response): Promise<void> {
  try {
    const deleted = await experienceService.deleteExperience(param(req, 'id'));
    if (!deleted) {
      res.status(404).json({ success: false, message: 'Experience not found' });
      return;
    }
    res.json({ success: true, data: null, message: 'Experience deleted' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete experience';
    res.status(500).json({ success: false, message });
  }
}

export async function getStats(_req: Request, res: Response): Promise<void> {
  try {
    const stats = await experienceService.getStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get stats';
    res.status(500).json({ success: false, message });
  }
}
