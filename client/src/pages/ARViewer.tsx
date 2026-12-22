import { useEffect, useState } from 'react';
import type { Experience } from '@shared/types';
import { getPublishedExperiences } from '../api/experiences.api';
import ARScene from '../components/ar/ARScene';
import ARLoadingOverlay from '../components/ar/ARLoadingOverlay';
import { Box } from 'lucide-react';

export default function ARViewer() {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await getPublishedExperiences();
        setExperiences(data);
      } catch {
        setError('Failed to load experiences');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  if (isLoading) {
    return <ARLoadingOverlay />;
  }

  if (error || experiences.length === 0) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-card">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-card rounded-2xl flex items-center justify-center border border-white/5">
            <Box className="w-10 h-10 text-zinc-600" />
          </div>
          <h2 className="text-xl font-semibold text-white mb-2">
            {error || 'No Experiences Available'}
          </h2>
          <p className="text-zinc-400 text-sm">
            {error ? 'Please try again later.' : 'No AR experiences have been published yet.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <ARScene experiences={experiences} />
      {/* Gallery of published targets: point the camera at one (open it on another screen or print it) */}
      <div className="fixed bottom-0 inset-x-0 z-50 bg-ink/90 border-t-3 border-ink p-3">
        <p className="font-display text-paper text-sm tracking-wide mb-2 uppercase">Scan one of these targets</p>
        <div className="flex gap-3 overflow-x-auto">
          {experiences.map((e) => (
            <a key={e._id} href={e.targetImageUrl} target="_blank" rel="noreferrer" className="shrink-0 border-2 border-paper bg-paper" title={e.name}>
              <img src={`${e.targetImageUrl}?tr=h-160`} alt={e.name} className="h-20 w-auto block" />
              <span className="block max-w-[160px] truncate px-1.5 py-0.5 text-[11px] font-bold text-ink">{e.name}</span>
            </a>
          ))}
        </div>
      </div>
    </>
  );
}
