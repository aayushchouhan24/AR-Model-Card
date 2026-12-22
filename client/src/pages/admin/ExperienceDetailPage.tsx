import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import QRCode from 'qrcode';
import { Copy, Download, Edit2, ExternalLink, Loader2 } from 'lucide-react';
import type { Experience, ExperienceAnalytics } from '@shared/types';
import { getAnalytics, getMyExperience, updateExperience } from '../../api/experiences.api';
import { apiError } from '../../api/client';
import AdminLayout from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Switch } from '../../components/ui/switch';
import { Label } from '../../components/ui/label';

/** /dashboard/x/:id: share link, QR code, target download, 14-day analytics. */
export default function ExperienceDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [exp, setExp] = useState<Experience | null>(null);
  const [stats, setStats] = useState<ExperienceAnalytics | null>(null);
  const [qr, setQr] = useState('');

  useEffect(() => {
    getMyExperience(id).then(setExp, (err) => { toast.error(apiError(err, 'Experience not found')); navigate('/dashboard'); });
    getAnalytics(id).then(setStats, () => {});
  }, [id, navigate]);

  const link = exp ? `${location.origin}${location.pathname}#/x/${exp.slug}` : '';
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { width: 512, margin: 2 }).then(setQr, () => setQr(''));
  }, [link]);

  async function togglePublish(published: boolean) {
    if (!exp) return;
    try {
      setExp(await updateExperience(exp._id, { published }));
      toast.success(published ? 'Published: the link works now' : 'Unpublished: the link is off');
    } catch (err) {
      toast.error(apiError(err, 'Could not update'));
    }
  }

  if (!exp) return <AdminLayout><div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin" /></div></AdminLayout>;

  const max = Math.max(1, ...(stats?.daily ?? []).map((d) => d.views));
  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to="/dashboard" className="text-sm text-zinc-400 underline">Dashboard</Link>
          <h2 className="text-3xl font-bold tracking-tight mt-1">{exp.name}</h2>
        </div>
        <div className="flex gap-3">
          <Link to={`/dashboard/x/${exp._id}/edit`}><Button variant="outline" className="gap-2"><Edit2 className="w-4 h-4" /> Edit</Button></Link>
          {exp.published && <a href={link} target="_blank" rel="noreferrer"><Button className="gap-2"><ExternalLink className="w-4 h-4" /> Open viewer</Button></a>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="p-6"><CardTitle>Share</CardTitle></CardHeader>
          <CardContent className="p-6 pt-0 space-y-5">
            <div className="flex items-center justify-between">
              <div><Label htmlFor="pub">Published</Label><p className="text-xs text-zinc-500">{exp.published ? 'Anyone with the link can open it.' : 'The link shows "not found" until you publish.'}</p></div>
              <Switch id="pub" checked={exp.published} onCheckedChange={togglePublish} />
            </div>
            <div className="flex gap-2">
              <input readOnly value={link} aria-label="Viewer link" className="flex-1 min-w-0 bg-card border-2 border-ink rounded px-3 py-2 text-sm font-mono" onFocus={(e) => e.target.select()} />
              <Button variant="outline" className="gap-2" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Link copied'))}><Copy className="w-4 h-4" /> Copy</Button>
            </div>
            <div className="flex flex-wrap gap-5 items-start">
              {qr && <img src={qr} alt="QR code for the viewer link" className="w-40 h-40 border-2 border-ink bg-[#fff]" />}
              <div className="space-y-2 text-sm">
                <p className="text-zinc-400 max-w-xs">Print the QR next to the target image. People scan it, then point the camera at the image.</p>
                {qr && <a href={qr} download={`${exp.slug}-qr.png`}><Button variant="outline" size="sm" className="gap-2"><Download className="w-4 h-4" /> QR code</Button></a>}{' '}
                <a href={exp.targetImageUrl} target="_blank" rel="noreferrer"><Button variant="outline" size="sm" className="gap-2"><Download className="w-4 h-4" /> Target image</Button></a>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-6"><CardTitle>Last 14 days</CardTitle></CardHeader>
          <CardContent className="p-6 pt-0">
            {!stats ? <Loader2 className="w-6 h-6 animate-spin" /> : (
              <>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div><div className="text-2xl font-bold">{stats.views}</div><div className="text-xs text-zinc-500">views</div></div>
                  <div><div className="text-2xl font-bold">{stats.detections}</div><div className="text-xs text-zinc-500">scans</div></div>
                  <div><div className="text-2xl font-bold">{stats.avgTrackedMs ? `${(stats.avgTrackedMs / 1000).toFixed(1)}s` : '–'}</div><div className="text-xs text-zinc-500">avg. time tracked</div></div>
                </div>
                {stats.daily.length ? (
                  <div className="flex items-end gap-1 h-32" role="img" aria-label="Views per day">
                    {stats.daily.map((d) => (
                      <div key={d.day} className="flex-1 bg-manga-red/80 min-h-[2px]" style={{ height: `${(d.views / max) * 100}%` }} title={`${d.day}: ${d.views} views, ${d.detections} scans`} />
                    ))}
                  </div>
                ) : <p className="text-sm text-zinc-500">No views yet. Share the link to start collecting stats.</p>}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
