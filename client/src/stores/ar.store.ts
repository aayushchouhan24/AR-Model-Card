import { create } from 'zustand';

interface TrackedTarget {
  experienceId: string;
  isVisible: boolean;
  currentAnimation: number;
  detectionStartTime: number | null;
}

interface ARState {
  trackedTargets: Map<string, TrackedTarget>;
  isInitialized: boolean;
  isLoading: boolean;
  loadingProgress: number;
  setInitialized: (val: boolean) => void;
  setLoading: (val: boolean) => void;
  setLoadingProgress: (val: number) => void;
  setTargetVisible: (id: string, visible: boolean) => void;
  cycleAnimation: (id: string, totalAnimations: number) => void;
  getTarget: (id: string) => TrackedTarget | undefined;
}

export const useARStore = create<ARState>((set, get) => ({
  trackedTargets: new Map(),
  isInitialized: false,
  isLoading: true,
  loadingProgress: 0,

  setInitialized: (val) => set({ isInitialized: val }),
  setLoading: (val) => set({ isLoading: val }),
  setLoadingProgress: (val) => set({ loadingProgress: val }),

  setTargetVisible: (id, visible) => {
    set((state) => {
      const targets = new Map(state.trackedTargets);
      const existing = targets.get(id);

      if (visible) {
        targets.set(id, {
          experienceId: id,
          isVisible: true,
          currentAnimation: existing?.currentAnimation ?? 0,
          detectionStartTime: existing?.detectionStartTime ?? Date.now(),
        });
      } else if (existing) {
        targets.set(id, { ...existing, isVisible: false, detectionStartTime: null });
      }

      return { trackedTargets: targets };
    });
  },

  cycleAnimation: (id, totalAnimations) => {
    set((state) => {
      const targets = new Map(state.trackedTargets);
      const existing = targets.get(id);
      if (!existing || totalAnimations <= 0) return state;

      const nextAnim = (existing.currentAnimation + 1) % totalAnimations;
      targets.set(id, { ...existing, currentAnimation: nextAnim });

      return { trackedTargets: targets };
    });
  },

  getTarget: (id) => get().trackedTargets.get(id),
}));
