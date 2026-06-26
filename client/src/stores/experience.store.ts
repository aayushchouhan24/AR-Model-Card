import { create } from 'zustand';
import type { Experience } from '@shared/types';
import * as experiencesApi from '../api/experiences.api';

interface ExperienceState {
  experiences: Experience[];
  isLoading: boolean;
  error: string | null;
  stats: { totalExperiences: number; totalDetections: number; avgDetectionTime: number } | null;
  fetchExperiences: () => Promise<void>;
  fetchStats: () => Promise<void>;
  createExperience: (formData: FormData) => Promise<Experience>;
  updateExperience: (id: string, formData: FormData) => Promise<Experience>;
  deleteExperience: (id: string) => Promise<void>;
}

export const useExperienceStore = create<ExperienceState>((set) => ({
  experiences: [],
  isLoading: false,
  error: null,
  stats: null,

  fetchExperiences: async () => {
    set({ isLoading: true, error: null });
    try {
      const experiences = await experiencesApi.getAllExperiences();
      set({ experiences, isLoading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch';
      set({ error: message, isLoading: false });
    }
  },

  fetchStats: async () => {
    try {
      const stats = await experiencesApi.getStats();
      set({ stats });
    } catch {
      /* stats are non-critical */
    }
  },

  createExperience: async (formData) => {
    set({ isLoading: true });
    try {
      const experience = await experiencesApi.createExperience(formData);
      set((state) => ({
        experiences: [experience, ...state.experiences],
        isLoading: false,
      }));
      return experience;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  updateExperience: async (id, formData) => {
    set({ isLoading: true });
    try {
      const updated = await experiencesApi.updateExperience(id, formData);
      set((state) => ({
        experiences: state.experiences.map((e) => (e._id === id ? updated : e)),
        isLoading: false,
      }));
      return updated;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  deleteExperience: async (id) => {
    await experiencesApi.deleteExperience(id);
    set((state) => ({
      experiences: state.experiences.filter((e) => e._id !== id),
    }));
  },
}));
