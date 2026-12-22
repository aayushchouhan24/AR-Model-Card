import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RotateCcw, ScanLine } from 'lucide-react';
import type { Experience } from '@shared/types';
import { ARSession, type SessionState } from '../../ar/session';
import { trackEvent } from '../../api/experiences.api';

interface ARViewProps {
  packUrl: string;
  /** Aligned to target indices in the .mind pack (null = skip). */
  targets: (Experience | null)[];
  /** Scan mode: opens an experience on first detection and returns its model URL (see SessionCallbacks). */
  resolveModel?: (experience: Experience) => Promise<string>;
}

/** Full-screen camera view. Owns one ARSession per mount; `retry` makes a fresh one. */
export default function ARView({ packUrl, targets, resolveModel }: ARViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<SessionState>('loading');
  const [error, setError] = useState('');
  const [active, setActive] = useState<Experience | undefined>();
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const resolveRef = useRef(resolveModel);
  resolveRef.current = resolveModel;
  // targets come from a fetch; keep the session keyed on identity, not on every parent render
  const targetsRef = useRef(targets);
  targetsRef.current = targets;

  useEffect(() => {
    if (!containerRef.current) return;
    setState('loading');
    const session = new ARSession(containerRef.current, packUrl, targetsRef.current, {
      onState: (s, info) => {
        setState(s);
        if (info?.error) setError(info.error);
        setActive(info?.active);
      },
      onDetection: (exp, ms) => trackEvent(exp.slug, 'detect', ms),
      resolveModel: resolveRef.current && ((exp) => resolveRef.current!(exp)),
      onRestart: () => setAttempt((a) => a + 1),
      onNotice: (m) => {
        setNotice(m);
        setTimeout(() => setNotice(''), 5000);
      },
    });
    session.start();
    // release the camera in background tabs; come back = fresh session
    const onHide = () => (document.visibilityState === 'hidden' ? session.stop() : setAttempt((a) => a + 1));
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      session.stop();
    };
  }, [packUrl, attempt]);

  return (
    <div className="fixed inset-0 bg-black ink-panel">
      <div ref={containerRef} className="ar-container" />

      <div className="absolute top-0 inset-x-0 z-40 flex items-center justify-between p-3 pointer-events-none">
        <Link to="/" className="manga-logo text-2xl pointer-events-auto drop-shadow">AR <span>Studio</span></Link>
        {state === 'tracking' && active && (
          <span className="bg-manga-red text-white font-display tracking-wide px-3 py-1 border-2 border-white">{active.name}</span>
        )}
      </div>

      {state === 'loading' && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/70 text-white">
          <Loader2 className="w-10 h-10 animate-spin" />
          <p className="font-display text-xl tracking-wide">Starting camera…</p>
          <p className="text-sm text-zinc-400">Allow camera access when your browser asks.</p>
        </div>
      )}

      {state === 'scanning' && (
        <div className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center">
          <div className="relative w-60 h-60 md:w-72 md:h-72 animate-pulse-bracket">
            {['top-0 left-0 border-t-4 border-l-4', 'top-0 right-0 border-t-4 border-r-4', 'bottom-0 left-0 border-b-4 border-l-4', 'bottom-0 right-0 border-b-4 border-r-4'].map((c) => (
              <div key={c} className={`absolute w-10 h-10 border-white ${c}`} />
            ))}
            <div className="absolute left-3 right-3 h-1 bg-manga-red animate-scan-line" />
          </div>
          <p className="mt-6 bg-black/80 text-white px-4 py-2 border-2 border-white font-bold text-sm flex items-center gap-2">
            <ScanLine className="w-4 h-4" /> Point your camera at the target image
          </p>
        </div>
      )}

      {state === 'error' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 p-6">
          <div className="max-w-sm text-center text-white space-y-4">
            <h3 className="text-3xl">Camera problem</h3>
            <p className="text-zinc-300">{error}</p>
            <button onClick={() => setAttempt((a) => a + 1)} className="manga-btn bg-manga-red text-white px-5 py-2 inline-flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Try again
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div role="status" className="absolute bottom-6 inset-x-4 z-40 mx-auto max-w-md bg-black/85 text-white border-2 border-white px-4 py-3 text-sm text-center">{notice}</div>
      )}
    </div>
  );
}
