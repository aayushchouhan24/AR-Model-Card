import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { Experience, ScanPack } from '@shared/types';
import { getScanPack } from '../../api/experiences.api';
import { apiError } from '../../api/client';
import ARView from '../../components/ar/ARView';
import TargetStrip from '../../components/ar/TargetStrip';
import StatusScreen from '../../components/StatusScreen';

/** /scan/:ownerId — multi-target mode from the owner's server-built combined .mind. */
export default function ScanPage() {
  const { ownerId = '' } = useParams();
  const [pack, setPack] = useState<ScanPack | null>(null);
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    getScanPack(ownerId).then(setPack, (err) => setMissing(apiError(err, 'This scan page does not exist.')));
  }, [ownerId]);

  if (missing) return <StatusScreen title={/limit/i.test(missing) ? 'Limit reached' : 'Not found'} text={missing} />;
  if (!pack) return <StatusScreen loading />;
  const live = pack.experiences.filter((e): e is Experience => !!e);
  if (!pack.packUrl || !live.length) return <StatusScreen title="Nothing to scan" text="No published experiences here yet." />;
  return <ARView packUrl={pack.packUrl} targets={pack.experiences} footer={<TargetStrip experiences={live} />} />;
}
