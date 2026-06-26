import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { Experience } from '@shared/types';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { Eye, Edit2, Trash2, ImageIcon, Calendar, Tag, Globe, Check } from 'lucide-react';

interface ExperienceCardProps {
  experience: Experience;
  onDelete: (id: string) => void;
  onTogglePublish: (id: string, published: boolean) => void;
}

export default function ExperienceCard({ experience, onDelete, onTogglePublish }: ExperienceCardProps) {
  const formattedDate = experience.createdAt 
    ? new Date(experience.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'May 23, 2024';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="relative group"
    >
      <div className="experience-inner p-1">
        <Card className="flex flex-col sm:flex-row overflow-hidden border border-white/5 bg-transparent relative z-10 transition-all duration-300 rounded-2xl">
        {/* Thumbnail View (Left) */}
        <div className="w-full sm:w-[320px] md:w-[360px] shrink-0">
          {experience.thumbnailUrl ? (
            <div className="w-full h-56 sm:h-full md:h-60 overflow-hidden rounded-l-2xl bg-zinc-900">
              <img
                src={experience.thumbnailUrl}
                alt={experience.name}
                className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
              />
            </div>
          ) : (
            <div className="w-full h-56 sm:h-full md:h-60 flex items-center justify-center text-white/20 bg-zinc-900 rounded-l-2xl">
              <ImageIcon className="w-12 h-12" />
            </div>
          )}

          {/* Status Badge */}
          <div className="absolute top-4 right-4">
            <Badge 
              variant="default"
              className={experience.published 
                ? "bg-zinc-700 text-white font-medium px-2 py-0.5 rounded shadow-sm gap-1 border-none" 
                  : "bg-zinc-800 text-zinc-300 font-medium px-2 py-0.5 rounded border-none"
              }
            >
              {experience.published && <Check className="w-3 h-3" />}
              {experience.published ? 'Published' : 'Draft'}
            </Badge>
          </div>
        </div>

        {/* Info details (Right) */}
        <div className="flex-1 p-6 flex flex-col justify-center">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-white font-bold text-xl mb-1 tracking-tight">{experience.name}</h3>
              <p className="text-zinc-400 text-sm">
                {experience.detectionCount} total scans • Scale {experience.scale}x
              </p>
            </div>
            <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white hover:bg-white/5 -mt-2 -mr-2">
              <span className="sr-only">More options</span>
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-5 h-5"><path d="M3.625 7.5C3.625 8.12132 3.11764 8.625 2.5 8.625C1.88236 8.625 1.375 8.12132 1.375 7.5C1.375 6.87868 1.88236 6.375 2.5 6.375C3.11764 6.375 3.625 6.87868 3.625 7.5ZM8.625 7.5C8.625 8.12132 8.11764 8.625 7.5 8.625C6.87868 8.625 6.375 8.12132 6.375 7.5C6.375 6.87868 6.87868 6.375 7.5 6.375C8.11764 6.375 8.625 6.87868 8.625 7.5ZM13.625 7.5C13.625 8.12132 13.1176 8.625 12.5 8.625C11.8824 8.625 11.375 8.12132 11.375 7.5C11.375 6.87868 11.8824 6.375 12.5 6.375C13.1176 6.375 13.625 6.87868 13.625 7.5Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path></svg>
            </Button>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-zinc-500 mt-4 mb-4">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formattedDate}</span>
            </div>
            <div className="w-1 h-1 bg-zinc-700 rounded-full" />
            <div className="flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>Product</span>
            </div>
            <div className="w-1 h-1 bg-zinc-700 rounded-full" />
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>Public</span>
            </div>
          </div>

          {/* @ts-ignore - Check if description exists */}
          {experience.description ? (
            <p className="text-zinc-400 text-sm mb-6 max-w-2xl">
              {/* @ts-ignore */}
              {experience.description}
            </p>
          ) : (
            <div className="mb-6" />
          )}

          <div className="mt-auto flex flex-wrap items-center gap-3">
            <Link to={`/admin/experiences/${experience._id}/edit`}>
              <Button variant="outline" size="sm" className="bg-transparent border-white/10 hover:bg-white/5 text-zinc-300 gap-2 font-medium px-3 sm:px-4">
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            </Link>
            
            <div className="flex-1" />

            <Button
              variant="outline"
              size="sm"
              className="bg-zinc-800 hover:bg-zinc-700 text-white gap-2 font-medium px-3 sm:px-4 rounded-md border border-white/5"
              onClick={() => onDelete(experience._id)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
    </motion.div>
  );
}
