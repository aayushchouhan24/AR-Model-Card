import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, ScanLine } from 'lucide-react';
import type { Experience } from '@shared/types';
import { deleteExperience, getMyExperiences, getStats } from '../../api/experiences.api';
import { apiError } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';
import AdminLayout from '../../components/admin/AdminLayout';
import ExperienceCard from '../../components/admin/ExperienceCard';
import { Meter } from '../../components/admin/Meter';
import { Pixel } from '../../components/retro';
import { formatBytes } from '@shared/plans';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog';

type Stats = Awaited<ReturnType<typeof getStats>>;

export default function DashboardPage() {
  const { me, user, refresh } = useAuthStore();
  const [list, setList] = useState<Experience[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Experience | null>(null);

  const load = () => {
    getMyExperiences().then(setList, (err) => { setList([]); toast.error(apiError(err, 'Could not load experiences')); });
    getStats().then(setStats, () => {});
    refresh();
  };
  useEffect(load, [refresh]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteExperience(deleteTarget._id);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(apiError(err, 'Could not delete'));
    } finally {
      setDeleteTarget(null);
    }
  }

  const limit = me?.limits.experiences;
  const used = me?.usage.experiences ?? list?.length ?? 0;
  const atLimit = limit !== undefined && used >= limit;
  const shown = (list ?? []).filter((e) => e.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <AdminLayout noScroll>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 shrink-0">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-zinc-500 mt-1">{me ? `${me.user.plan} plan` : 'Your AR experiences.'}</p>
        </div>
        <div className="flex gap-3">
          {user && <a href={`#/scan/${user.id}`} target="_blank" rel="noreferrer"><Button variant="outline" className="gap-2"><ScanLine className="w-4 h-4" /> Scan page</Button></a>}
          {atLimit
            ? <Button disabled title="Delete an experience to make room">Plan limit reached</Button>
            : <Link to="/dashboard/new"><Button className="gap-2 btn-red"><Plus className="w-4 h-4" /> New experience</Button></Link>}
        </div>
      </div>

      <div className="manga-panel bg-[#fff] p-5 mb-8 shrink-0">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <Meter label="Experiences" used={used} max={me?.limits.experiences ?? 1} />
          <Meter label="Scans this month" used={me?.usage.scans ?? 0} max={me?.limits.scansPerMonth ?? 30} />
          <Meter label="Viewer bandwidth" used={me?.usage.bytes ?? 0} max={me?.limits.bandwidthPerMonth ?? 1} format={formatBytes} unlimitedAt={1e12} />
        </div>
        <p className="text-xs text-zinc-500 mt-4">
          {stats ? `${stats.totalViews} views · ${stats.totalDetections} scans tracked · ${stats.avgDetectionTime ? (stats.avgDetectionTime / 1000).toFixed(1) + 's average' : 'no tracking yet'} all time. ` : ''}
          Counters reset on the 1st of each month. When a limit is reached, your viewer links pause until then.
        </p>
      </div>

      <div className="bg-card manga-panel rounded-2xl p-4 md:p-6 flex flex-col flex-1 min-h-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 shrink-0">
          <h3 className="text-xl font-semibold">Your experiences</h3>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search experiences"
            className="bg-card border-2 border-ink rounded px-4 py-2.5 text-sm w-full sm:w-72" />
        </div>
        <div className="flex-1 overflow-y-auto min-h-0 pr-2 custom-scrollbar">
          {list === null ? (
            <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-500" /></div>
          ) : !list.length ? (
            <div className="text-center py-20 border-2 border-dashed border-ink rounded">
              <Pixel name="cube" px={7} className="mx-auto mb-4 float-slow" />
              <h3 className="text-lg font-semibold mb-2">No experiences yet</h3>
              <p className="text-zinc-400 text-sm mb-5">Create one in under a minute with the demo image and model.</p>
              <Link to="/dashboard/new"><Button className="btn-red">Create your first experience</Button></Link>
            </div>
          ) : !shown.length ? (
            <p className="text-center py-20 text-zinc-400">Nothing matches "{search}".</p>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {shown.map((e) => <ExperienceCard key={e._id} experience={e} onDelete={() => setDeleteTarget(e)} />)}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete "{deleteTarget?.name}"?</DialogTitle>
            <DialogDescription>Its files and stats are removed and its link stops working. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button onClick={confirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
