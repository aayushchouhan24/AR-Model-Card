/** Pixel usage bar: used / max, turns red at 90%. */
export function Meter({ label, used, max, format = (n: number) => n.toLocaleString(), unlimitedAt = 1e9 }: {
  label: string; used: number; max: number; format?: (n: number) => string;
  /** max at or above this reads as unlimited (the unlimited plan uses 1e9 scans, 1e15 bytes) */
  unlimitedAt?: number;
}) {
  const unlimited = max >= unlimitedAt;
  const pct = unlimited ? 0 : Math.min(100, (used / Math.max(1, max)) * 100);
  const cells = 12, filled = Math.round((pct / 100) * cells);
  return (
    <div>
      <div className="flex justify-between gap-2 text-xs">
        <span className="pixel-label text-[10px]">{label}</span>
        <span className="font-medium">{format(used)}{unlimited ? '' : ` / ${format(max)}`}</span>
      </div>
      <div className="flex gap-[3px] mt-1.5" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={unlimited ? undefined : max} aria-valuenow={used}>
        {Array.from({ length: cells }, (_, i) => (
          <span key={i} className="h-3 flex-1" style={{ background: i < filled ? (pct >= 90 ? '#e5383b' : '#5d8fe3') : '#dfe2d8', boxShadow: '0 0 0 1.5px #1d2142' }} />
        ))}
      </div>
      {unlimited && <div className="text-[10px] text-zinc-500 mt-1">unlimited</div>}
    </div>
  );
}
