import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useExperienceStore } from '../../stores/experience.store';
import AdminLayout from '../../components/admin/AdminLayout';
import ExperienceCard from '../../components/admin/ExperienceCard';
import StatsCard from '../../components/admin/StatsCard';
import { Button } from '../../components/ui/button';
import { Plus, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";

export default function DashboardPage() {
  const { experiences, isLoading, stats, fetchExperiences, fetchStats, deleteExperience, updateExperience } = useExperienceStore();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    fetchExperiences();
    fetchStats();
  }, [fetchExperiences, fetchStats]);

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteExperience(deleteTarget);
      toast.success('Experience deleted');
      fetchStats();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleTogglePublish(id: string, published: boolean) {
    try {
      const formData = new FormData();
      formData.append('published', String(published));
      await updateExperience(id, formData);
      toast.success(published ? 'Published!' : 'Unpublished');
    } catch {
      toast.error('Failed to update');
    }
  }

  return (
    <AdminLayout noScroll>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 shrink-0">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-white">Dashboard</h2>
          <p className="text-zinc-400 mt-1">Manage your AR experiences and view metrics</p>
        </div>
        <Link to="/admin/experiences/new">
          <Button className="btn-gradient gap-2 font-medium rounded-xl px-4 py-2 w-full sm:w-auto">
            <Plus className="w-4 h-4" />
            Create New Experience
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6 mb-8 md:mb-10 shrink-0">
        <StatsCard
          label="Total Experiences"
          value={stats?.totalExperiences ?? experiences.length}
          icon="🎯"
        />
        <StatsCard
          label="Total Detections"
          value={stats?.totalDetections ?? 0}
          icon="📱"
        />
        <StatsCard
          label="Avg. Detection Time"
          value={stats?.avgDetectionTime ? `${(stats.avgDetectionTime / 1000).toFixed(1)}s` : '1.1s'}
          icon="⏱️"
        />
      </div>

      {/* Experience grid wrapped in large rounded panel */}
      <div className="bg-card manga-panel border border-white/5 rounded-2xl p-4 md:p-6 flex flex-col flex-1 min-h-0">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6 shrink-0">
          <h3 className="text-xl font-semibold text-white">Your Experiences</h3>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search experiences..."
                className="bg-card border border-white/8 rounded-xl pl-10 pr-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-manga-red w-full sm:w-72 placeholder:text-zinc-500 shadow-sm"
              />
            </div>
            <Button variant="outline" className="border-white/10 text-zinc-300 hover:bg-white/5 hover:text-white gap-2 bg-transparent justify-center">
              <Filter className="w-4 h-4" />
              Filter
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 pr-2 custom-scrollbar">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-500"></div>
            </div>
          ) : experiences.length === 0 ? (
            <div className="text-center py-20 border border-dashed border-white/10 rounded-xl">
              <div className="w-16 h-16 mx-auto mb-4 bg-zinc-900 rounded-full flex items-center justify-center">
                <span className="text-3xl">✨</span>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">No experiences yet</h3>
              <p className="text-zinc-400 text-sm">Create your first AR experience to get started.</p>
            </div>
          ) : (
            <>
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  <AnimatePresence>
                    {experiences.map((exp) => (
                      <ExperienceCard
                        key={exp._id}
                        experience={exp}
                        onDelete={setDeleteTarget}
                        onTogglePublish={handleTogglePublish}
                      />
                    ))}
                  </AnimatePresence>
                </div>
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-white/5">
                  <p className="text-sm text-zinc-400">
                    Showing {experiences.length} of {experiences.length} experience{experiences.length !== 1 ? 's' : ''}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" className="w-8 h-8 rounded bg-transparent border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white">
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="w-8 h-8 rounded bg-zinc-800 border-white/10 text-white">
                      1
                    </Button>
                    <Button variant="outline" size="icon" className="w-8 h-8 rounded bg-transparent border-white/5 text-zinc-400 hover:bg-white/5 hover:text-white">
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="bg-zinc-950 border border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Delete Experience</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Are you sure you want to delete this experience? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="border-white/10 text-zinc-300 hover:bg-white/5 hover:text-white" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="outline" className="bg-zinc-800 hover:bg-zinc-700 text-white border border-white/5" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
