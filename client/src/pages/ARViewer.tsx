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
      <div className="fixed inset-0 flex items-center justify-center bg-[#0b0b0d]">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-[#121217] rounded-2xl flex items-center justify-center border border-white/5">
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

  return <ARScene experiences={experiences} />;
}
