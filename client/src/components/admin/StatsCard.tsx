import { motion } from 'framer-motion';
import { Card, CardContent } from '../ui/card';
import { Box, Target, Clock, LucideIcon } from 'lucide-react';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: string;
  subtext?: string;
  gradient?: string;
}

export default function StatsCard({ label, value, icon, subtext }: StatsCardProps) {
  // Map standard emojis to glowing Lucide icons & color schemes
  let IconComponent: LucideIcon = Target;
  let iconColor = "text-zinc-300 bg-[#111115] border-white/5";

  if (icon === '🎯') {
    IconComponent = Box;
    iconColor = "text-zinc-300 bg-[#111115] border-white/5";
    subtext = subtext || "Published experiences";
  } else if (icon === '📱' || icon === 'scan') {
    IconComponent = Target;
    iconColor = "text-zinc-300 bg-[#111115] border-white/5";
    subtext = subtext || "All time detections";
  } else if (icon === '⏱️' || icon === 'time') {
    IconComponent = Clock;
    iconColor = "text-zinc-300 bg-[#111115] border-white/5";
    subtext = subtext || "Average across all experiences";
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="relative group h-full"
    >
      <Card className="overflow-hidden border border-white/5 bg-[#13131A] relative z-10 hover:border-white/10 transition-all duration-300 h-full p-8">
        {/* Dotted overlay on the right */}
        <div className="absolute right-6 top-6 bottom-6 w-36 pointer-events-none stats-dot-bg rounded-xl" />
        
        <CardContent className="p-0 flex items-start gap-4">
          <div className={`p-4 rounded-xl border flex items-center justify-center shrink-0 ${iconColor}`}>
            <IconComponent className="w-8 h-8" />
          </div>
          
          <div className="flex flex-col">
            <h4 className="text-sm font-medium text-zinc-400 mb-1">
              {label}
            </h4>
            <div className="text-3xl font-bold tracking-tight text-white mb-2">
              {value}
            </div>
            {subtext && (
              <p className="text-xs text-zinc-500 font-medium">
                {subtext}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
