import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { Experience } from '@shared/types';
import { getPublicExperience, trackEvent } from '../../api/experiences.api';
import { apiError } from '../../api/client';
import ARView from '../../components/ar/ARView';
import TargetStrip from '../../components/ar/TargetStrip';
import StatusScreen from '../../components/StatusScreen';

/** /x/:slug — one experience, its own precompiled .mind (no in-browser compiling, one target to match). */
export default function ViewerPage() {
  const { slug = '' } = useParams();
  const [exp, setExp] = useState<Experience | null>(null);
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    getPublicExperience(slug).then((e) => {
      setExp(e);
      trackEvent(e.slug, 'view');
    }, (err) => setMissing(apiError(err, 'This AR experience does not exist or is not published.')));
  }, [slug]);

  if (missing) return <StatusScreen title={/limit/i.test(missing) ? 'Limit reached' : 'Not found'} text={missing} />;
  if (!exp) return <StatusScreen loading />;
  return <ARView packUrl={exp.trackingFileUrl} targets={[exp]} footer={<TargetStrip experiences={[exp]} title="Point your camera at this image" />} />;
}
