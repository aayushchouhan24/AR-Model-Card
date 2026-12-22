import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { Experience, ScanPack } from '@shared/types';
import { getPublicExperience, getScanPack } from '../../api/experiences.api';
import { apiError } from '../../api/client';
import ARView from '../../components/ar/ARView';
import StatusScreen from '../../components/StatusScreen';

/** /scan — the universal scanner; /scan/:ownerId — one owner's targets. Models load only once their target is seen. */
const openModel = (e: Experience) => getPublicExperience(e.slug).then((x) => x.modelFileUrl);

export default function ScanPage() {
  const { ownerId } = useParams();
  const [pack, setPack] = useState<ScanPack | null>(null);
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    getScanPack(ownerId).then(setPack, (err) => setMissing(apiError(err, 'This scan page does not exist.')));
  }, [ownerId]);

  if (missing) return <StatusScreen title={/limit/i.test(missing) ? 'Limit reached' : 'Not found'} text={missing} />;
  if (!pack) return <StatusScreen loading />;
  const live = pack.experiences.filter((e): e is Experience => !!e);
  if (!pack.packUrl || !live.length) return <StatusScreen title="Nothing to scan" text="No published experiences here yet." />;
  return <ARView packUrl={pack.packUrl} targets={pack.experiences} resolveModel={openModel} />;
}
