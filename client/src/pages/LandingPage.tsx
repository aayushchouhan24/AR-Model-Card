import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Experience } from '@shared/types';
import { getShowcase } from '../api/experiences.api';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/button';

const STEPS = [
  ['Upload', 'A target image and an animated GLB model. Tracking data is compiled in your browser.'],
  ['Place', 'Scale, rotate and move the model on the image in a live 3D preview.'],
  ['Share', 'Send the link or print the QR code. It opens in any phone browser, no app.'],
];

/** Public home page: what it is, how it works, live examples to scan. */
export default function LandingPage() {
  const [items, setItems] = useState<Experience[] | null>(null);
  const signedIn = useAuthStore((s) => !!s.token);
  useEffect(() => { getShowcase().then(setItems, () => setItems([])); }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="ink-panel border-b-4 border-ink">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center justify-between">
          <h1 className="manga-logo text-3xl">AR <span>Studio</span></h1>
          <nav className="flex gap-3">
            {signedIn
              ? <Link to="/dashboard"><Button>Dashboard</Button></Link>
              : <><Link to="/login"><Button variant="outline">Sign in</Button></Link><Link to="/signup"><Button>Start free</Button></Link></>}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5">
        <section className="py-16 md:py-24 relative">
          <div className="speed-lines absolute inset-0 pointer-events-none" />
          <div className="relative max-w-2xl">
            <h2 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.05]">Put a 3D model on any printed image.</h2>
            <p className="text-lg text-zinc-400 mt-5">Image-tracked web AR for business cards, posters and packaging. Upload, place, share a link. Viewers need only a phone browser.</p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to={signedIn ? '/dashboard/new' : '/signup'}><Button size="lg">Create an experience</Button></Link>
              {items?.[0] && <Link to={`/scan/${items[0].owner}`}><Button size="lg" variant="outline">Try the live demo</Button></Link>}
            </div>
          </div>
        </section>

        <section className="grid md:grid-cols-3 gap-5 pb-16" aria-label="How it works">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="manga-panel bg-card p-6 rounded">
              <div className="font-display text-manga-red text-sm">STEP {i + 1}</div>
              <h3 className="text-xl font-bold mt-1">{title}</h3>
              <p className="text-zinc-400 text-sm mt-2">{text}</p>
            </div>
          ))}
        </section>

        {!!items?.length && (
          <section className="pb-20">
            <h3 className="text-2xl font-bold mb-2">Scan one of these</h3>
            <p className="text-zinc-400 text-sm mb-6">Open an image on another screen (or print it), then open its viewer on your phone and point the camera at it.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {items.map((e) => (
                <Link key={e._id} to={`/x/${e.slug}`} className="manga-panel bg-card block rounded overflow-hidden">
                  <img src={`${e.targetImageUrl}?tr=h-320`} alt={`${e.name} target image`} className="w-full aspect-square object-cover bg-paper" loading="lazy" />
                  <div className="p-3 font-bold text-sm truncate">{e.name}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
