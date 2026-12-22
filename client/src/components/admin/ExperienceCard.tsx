import { Link } from 'react-router-dom';
import type { Experience } from '@shared/types';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { Edit2, Trash2, ImageIcon, BarChart3, ExternalLink } from 'lucide-react';

interface ExperienceCardProps {
  experience: Experience;
  onDelete: (id: string) => void;
}

export default function ExperienceCard({ experience: e, onDelete }: ExperienceCardProps) {
  const date = new Date(e.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return (
    <div className="experience-inner p-1">
      <Card className="flex flex-col lg:flex-row overflow-hidden relative">
        <Link to={`/dashboard/x/${e._id}`} className="w-full lg:w-[300px] shrink-0 border-b-3 lg:border-b-0 lg:border-r-3 border-ink relative block">
          {e.thumbnailUrl || e.targetImageUrl ? (
            <img src={e.thumbnailUrl || `${e.targetImageUrl}?tr=h-320`} alt={e.name} className="w-full h-48 lg:h-full object-cover bg-zinc-900" />
          ) : (
            <div className="w-full h-48 lg:h-full flex items-center justify-center text-white/20 bg-zinc-900"><ImageIcon className="w-12 h-12" /></div>
          )}
          <Badge className="absolute top-3 right-3">{e.published ? 'Published' : 'Draft'}</Badge>
        </Link>
        <div className="flex-1 p-6 flex flex-col">
          <Link to={`/dashboard/x/${e._id}`}><h3 className="font-bold text-xl mb-1 tracking-tight">{e.name}</h3></Link>
          <p className="text-zinc-400 text-sm">{e.viewCount} views · {e.detectionCount} scans · created {date}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to={`/dashboard/x/${e._id}`}><Button variant="outline" size="sm" className="gap-2"><BarChart3 className="w-3.5 h-3.5" /> Share & stats</Button></Link>
            <Link to={`/dashboard/x/${e._id}/edit`}><Button variant="outline" size="sm" className="gap-2"><Edit2 className="w-3.5 h-3.5" /> Edit</Button></Link>
            {e.published && <a href={`#/x/${e.slug}`} target="_blank" rel="noreferrer"><Button variant="outline" size="sm" className="gap-2"><ExternalLink className="w-3.5 h-3.5" /> Open</Button></a>}
            <div className="flex-1" />
            <Button variant="outline" size="sm" className="gap-2" onClick={() => onDelete(e._id)} aria-label={`Delete ${e.name}`}>
              <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
