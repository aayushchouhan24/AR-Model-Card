import type { CSSProperties, ReactNode } from 'react';

/* Retro toy-box pieces: pixel sprites, torn paper edges, starburst callouts, a handheld console frame. All drawn here. */

const PALETTE: Record<string, string> = {
  k: '#1d2142', w: '#ffffff', r: '#e5383b', y: '#ffd23f', p: '#f6a9c8', b: '#5d8fe3', g: '#c3c7cf', d: '#7d8494', s: '#9fcf8a',
};

export const SPRITES = {
  heart: ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'],
  robot: ['....kk....', '....yk....', '..kkkkkk..', '.kwwwwwwk.', '.kwkwwkwk.', '.kwwwwwwk.', '.kwwrrwwk.', '..kkkkkk..', 'kkggggggkk', 'kgkggggkgk', 'kgkggggkgk', '..kgkkgk..', '..kk..kk..'],
  phone: ['kkkkkkkk', 'kbbbbbbk', 'kbwwbbbk', 'kbwbbbbk', 'kbbbbbbk', 'kbbbbybk', 'kbbbyyyk', 'kbbbbbbk', 'kkkkkkkk', 'kggkkggk', 'kkkkkkkk'],
  star: ['...k...', '..kyk..', 'kkyyykk', 'kyyyyyk', '.kyyyk.', 'kyykyyk', 'kk...kk'],
  cube: ['...kk...', '.kkwwkk.', 'kwwwwwwk', 'kkwwwwkk', 'kbkkkkpk', 'kbbbpppk', '.kkbpkk.', '...kk...'],
  cartridge: ['kkkkkkkkkk', 'kggggggggk', 'kgkkkkkkgk', 'kgkrrrrkgk', 'kgkryyrkgk', 'kgkrrrrkgk', 'kgkkkkkkgk', 'kggggggggk', 'kgkgkgkggk', 'kkkkkkkkkk'],
  sparkle: ['..w..', '..w..', 'wwwww', '..w..', '..w..'],
  block: ['kkkkkkkkk', 'kyyykpppk', 'kyyykpppk', 'kkkkkkkkk', 'kpppksssk', 'kpppksssk', 'kkkkkkkkk'],
} as const;
export type SpriteName = keyof typeof SPRITES;

/** One pixel sprite as crisp SVG rects. `px` = rendered size of one pixel. */
export function Pixel({ name, px = 6, className = '', style, title }: { name: SpriteName; px?: number; className?: string; style?: CSSProperties; title?: string }) {
  const rows = SPRITES[name];
  const w = rows[0].length, h = rows.length;
  return (
    <svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" className={className} style={style}
      role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {rows.flatMap((row, y) => [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={PALETTE[c]} />)))}
    </svg>
  );
}

// Deterministic jagged line so the edge is the same on every render.
function jagged(seed: number, n = 90) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(`${(i / n) * 1200},${4 + rnd() * 22 + (i % 7 === 0 ? 8 : 0)}`);
  return pts.join(' ');
}

/** Torn paper edge: the top of the next section, in that section's colour. Place it at the very bottom of a section. */
export function Torn({ color, seed = 7, className = '' }: { color: string; seed?: number; className?: string }) {
  const line = jagged(seed);
  return (
    <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className={`block w-full h-7 md:h-10 -mb-px ${className}`} aria-hidden>
      <polygon points={`0,40 ${line} 1200,40`} fill="rgba(255,255,255,.9)" transform="translate(0,-4)" />
      <polygon points={`0,40 ${line} 1200,40`} fill={color} />
    </svg>
  );
}

/** Starburst callout bubble. */
export function Burst({ children, className = '', size = 190 }: { children: ReactNode; className?: string; size?: number }) {
  const n = 18;
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? 0.78 : 1, a = (i / (n * 2)) * Math.PI * 2;
    return `${50 + Math.cos(a) * 48 * r},${50 + Math.sin(a) * 48 * r}`;
  }).join(' ');
  return (
    <div className={`relative grid place-items-center text-center ${className}`} style={{ width: size, height: size * 0.72 }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
        <polygon points={pts} fill="#fff" stroke="#1d2142" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative px-8 text-[13px] leading-snug font-medium text-[#1d2142]">{children}</div>
    </div>
  );
}

/** Handheld-console frame around a screen (video, image, anything). */
export function Handheld({ children, top = 'AR STUDIO', bottom = 'LIVE DEMO', className = '' }: { children: ReactNode; top?: string; bottom?: string; className?: string }) {
  const knob = 'w-7 h-7 md:w-9 md:h-9 rounded-full bg-[#e5383b] shadow-[inset_-3px_-3px_0_rgba(0,0,0,.25),0_0_0_3px_#9aa0ab]';
  return (
    <div className={`relative rounded-[22px] bg-[#d9dce1] p-4 md:p-6 shadow-[inset_-6px_-6px_0_rgba(0,0,0,.08),0_14px_0_rgba(29,33,66,.25)] ${className}`}>
      <div className="flex items-center gap-3 md:gap-6">
        <div className="hidden sm:flex flex-col gap-5 items-center" aria-hidden><span className={knob} /><span className={knob} /></div>
        <div className="flex-1 rounded-xl bg-[#3a3f4b] p-2.5 md:p-3.5">
          <div className="pixel-label text-center text-[10px] md:text-xs text-white/90 pb-2 tracking-[.2em]">{top}</div>
          <div className="overflow-hidden rounded-md bg-[#000] aspect-[16/10]">{children}</div>
          <div className="pixel-label text-center text-[10px] md:text-xs text-white/90 pt-2 tracking-[.2em]">{bottom}</div>
        </div>
        <div className="hidden sm:flex flex-col gap-5 items-center" aria-hidden>
          <span className="pixel-label text-[9px] text-[#5b6170]">play</span><span className={knob} /><span className={knob} />
        </div>
      </div>
    </div>
  );
}

/** Small pixel-pill label, like a sticker tab. */
export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`manga-btn inline-flex items-center gap-1.5 bg-[#fff] text-[#1d2142] px-3 py-1 text-[10px] ${className}`}>{children}</span>;
}
