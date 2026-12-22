import type { Experience } from '@shared/types';

/** Bottom strip of target images: open one on another screen (or print it) and point the camera at it. */
export default function TargetStrip({ experiences, title = 'Scan one of these targets' }: { experiences: Experience[]; title?: string }) {
  return (
    <div className="bg-ink/90 border-t-3 border-ink p-3">
      <p className="font-display text-paper text-sm tracking-wide mb-2 uppercase">{title}</p>
      <div className="flex gap-3 overflow-x-auto">
        {experiences.map((e) => (
          <a key={e._id} href={e.targetImageUrl} target="_blank" rel="noreferrer" className="shrink-0 border-2 border-paper bg-paper" title={`Open ${e.name} target`}>
            <img src={`${e.targetImageUrl}?tr=h-160`} alt={`${e.name} target image`} className="h-20 w-auto block" />
            <span className="block max-w-[160px] truncate px-1.5 py-0.5 text-[11px] font-bold text-ink">{e.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
