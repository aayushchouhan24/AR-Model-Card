import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import type { AdminUser, AdminUserPatch, Experience, PlanName, Role } from '@shared/types';
import { PLANS, formatBytes } from '@shared/plans';
import { deleteUser, listUsers, updateUser, userExperiences } from '../../api/admin.api';
import { apiError } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';
import AdminLayout from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/button';
import { Switch } from '../../components/ui/switch';
import { Label } from '../../components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Meter } from '../../components/admin/Meter';

const MB = 1024 * 1024;
const field = 'bg-[#fff] px-2.5 py-2 text-sm w-full shadow-[0_0_0_2px_#1d2142]';

/** One user: role, plan, ban, limit overrides, usage, experiences. Saves only what changed. */
function UserCard({ u, self, onSaved, onDelete }: { u: AdminUser; self: boolean; onSaved: (u: AdminUser) => void; onDelete: () => void }) {
  const [role, setRole] = useState<Role>(u.role);
  const [plan, setPlan] = useState<PlanName>(u.plan);
  const [banned, setBanned] = useState(u.banned);
  const [exp, setExp] = useState(u.overrides.experiences?.toString() ?? '');
  const [scans, setScans] = useState(u.overrides.scansPerMonth?.toString() ?? '');
  const [bw, setBw] = useState(u.overrides.bandwidthPerMonth !== undefined ? String(Math.round(u.overrides.bandwidthPerMonth / MB)) : '');
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<Experience[] | null>(null);
  const num = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s))));

  async function save(extra: AdminUserPatch = {}) {
    setBusy(true);
    try {
      const bwNum = num(bw);
      onSaved(await updateUser(u.id, {
        role, plan, banned,
        limits: { experiences: num(exp), scansPerMonth: num(scans), bandwidthPerMonth: bwNum === null ? null : bwNum * MB },
        ...extra,
      }));
      toast.success(`Saved ${u.email}`);
    } catch (err) {
      toast.error(apiError(err, 'Could not save'));
    } finally {
      setBusy(false);
    }
  }

  const toggleList = () => (list ? setList(null) : userExperiences(u.id).then(setList, (e) => toast.error(apiError(e))));

  return (
    <div className={`manga-panel bg-[#fff] p-5 ${u.banned ? 'opacity-70' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-bold truncate">{u.name || u.email}{self && <span className="pixel-label text-[10px] ml-2 text-[#e5383b]">you</span>}</div>
          <div className="text-xs text-zinc-500 truncate">{u.email} · joined {u.createdAt.slice(0, 10)}</div>
        </div>
        {u.banned && <span className="pixel-label text-[10px] bg-[#e5383b] text-white px-2 py-1">Banned</span>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
        <Meter label="Experiences" used={u.usage.experiences} max={u.limits.experiences} />
        <Meter label={`Scans (${u.usage.month})`} used={u.usage.scans} max={u.limits.scansPerMonth} />
        <Meter label="Bandwidth" used={u.usage.bytes} max={u.limits.bandwidthPerMonth} format={formatBytes} unlimitedAt={1e12} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mt-5 items-end">
        <label className="space-y-1"><span className="pixel-label text-[10px]">Role</span>
          <select value={role} disabled={self} onChange={(e) => setRole(e.target.value as Role)} className={field}><option value="user">User</option><option value="admin">Admin</option></select></label>
        <label className="space-y-1"><span className="pixel-label text-[10px]">Plan</span>
          <select value={plan} onChange={(e) => setPlan(e.target.value as PlanName)} className={field} disabled={role === 'admin'}>
            {(['free', 'pro', 'unlimited'] as const).map((p) => <option key={p} value={p}>{p}</option>)}
          </select></label>
        <label className="space-y-1"><span className="pixel-label text-[10px]">Max experiences</span>
          <input type="number" min={0} value={exp} placeholder={cap(PLANS[plan].experiences, 500)} onChange={(e) => setExp(e.target.value)} disabled={role === 'admin'} className={field} /></label>
        <label className="space-y-1"><span className="pixel-label text-[10px]">Scans / month</span>
          <input type="number" min={0} value={scans} placeholder={cap(PLANS[plan].scansPerMonth, 1e9)} onChange={(e) => setScans(e.target.value)} disabled={role === 'admin'} className={field} /></label>
        <label className="space-y-1"><span className="pixel-label text-[10px]">Bandwidth MB / month</span>
          <input type="number" min={0} value={bw} placeholder={cap(Math.round(PLANS[plan].bandwidthPerMonth / MB), 1e9)} onChange={(e) => setBw(e.target.value)} disabled={role === 'admin'} className={field} /></label>
        <div className="flex items-center gap-2 pb-2">
          <Switch id={`ban-${u.id}`} checked={banned} disabled={self} onCheckedChange={setBanned} />
          <Label htmlFor={`ban-${u.id}`}>Banned</Label>
        </div>
      </div>
      <p className="text-[11px] text-zinc-500 mt-2">Empty limit = plan default. Admins always get unlimited.</p>

      <div className="flex flex-wrap gap-3 mt-4">
        <Button size="sm" className="btn-red" disabled={busy} onClick={() => save()}>{busy && <Loader2 className="w-3 h-3 animate-spin" />} Save</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => save({ resetUsage: true })}>Reset this month's usage</Button>
        <Button size="sm" variant="outline" onClick={toggleList}>{list ? 'Hide' : 'Show'} experiences ({u.usage.experiences})</Button>
        <div className="flex-1" />
        {!self && <Button size="sm" variant="outline" onClick={onDelete}>Delete user</Button>}
      </div>

      {list && (
        <ul className="mt-4 space-y-2 text-sm">
          {!list.length && <li className="text-zinc-500">No experiences.</li>}
          {list.map((e) => (
            <li key={e._id} className="flex flex-wrap items-center gap-3 bg-[#eef0ea] px-3 py-2">
              <span className="font-medium flex-1 min-w-0 truncate">{e.name}</span>
              <span className="text-xs text-zinc-500">{e.published ? 'published' : 'draft'} · {e.viewCount} views</span>
              <Link to={`/dashboard/x/${e._id}`} className="underline text-xs">Share & stats</Link>
              <Link to={`/dashboard/x/${e._id}/edit`} className="underline text-xs">Edit</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** /dashboard/admin: every account, with role, plan, limits and bans. */
// unlimited plan values are huge sentinels; show them as a word, not a 9-digit number
const cap = (n: number, unlimitedAt: number) => (n >= unlimitedAt ? 'unlimited' : String(n));

export default function AdminUsersPage() {
  const me = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [q, setQ] = useState('');
  const [doomed, setDoomed] = useState<AdminUser | null>(null);

  useEffect(() => {
    const t = setTimeout(() => listUsers(q).then(setUsers, (e) => { toast.error(apiError(e)); setUsers([]); }), 250);
    return () => clearTimeout(t);
  }, [q]);

  async function confirmDelete() {
    if (!doomed) return;
    try {
      await deleteUser(doomed.id);
      setUsers((l) => l?.filter((x) => x.id !== doomed.id) ?? null);
      toast.success(`Deleted ${doomed.email}`);
    } catch (e) {
      toast.error(apiError(e, 'Could not delete'));
    } finally {
      setDoomed(null);
    }
  }

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2>Users</h2>
          <p className="text-zinc-500 mt-1">{users ? `${users.length} account${users.length === 1 ? '' : 's'}` : 'Loading…'}</p>
        </div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or name" aria-label="Search users" className={`${field} sm:w-72`} />
      </div>
      {!users ? <Loader2 className="w-8 h-8 animate-spin mx-auto my-16" /> : (
        <div className="space-y-6">
          {users.map((u) => (
            <UserCard key={u.id} u={u} self={u.id === me?.id}
              onSaved={(n) => setUsers((l) => l?.map((x) => (x.id === n.id ? n : x)) ?? null)} onDelete={() => setDoomed(u)} />
          ))}
        </div>
      )}
      <Dialog open={!!doomed} onOpenChange={(o) => !o && setDoomed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {doomed?.email}?</DialogTitle>
            <DialogDescription>Their account, {doomed?.usage.experiences} experience(s) and all uploaded files are removed. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDoomed(null)}>Cancel</Button>
            <Button className="btn-red" onClick={confirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
