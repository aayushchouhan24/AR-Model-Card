import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Experience } from '@shared/types';
import { PLANS, formatBytes } from '@shared/plans';
import { getShowcase } from '../api/experiences.api';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/button';
import { Burst, Chip, Handheld, Pixel, Torn } from '../components/retro';

const DEMO_VIDEO = 'https://ik.imagekit.io/technoaayush/portfolio/shots/ar-model-card.mp4';
const PAPER = '#fbfaf5', SAGE = '#b9c0b0', SKY = '#5d8fe3', INK = '#1d2142';

const STEPS = [
  { sprite: 'cartridge', title: 'Upload', text: 'Drop in a target image and an animated GLB. The tracking data compiles right in your browser.' },
  { sprite: 'cube', title: 'Place', text: 'Scale, turn and move the model on the image in a live 3D preview. Pick the animation.' },
  { sprite: 'phone', title: 'Share', text: 'Send the link or print the QR code. It opens in any phone browser: nothing to install.' },
] as const;

const free = PLANS.free;

/** Public home page: what it is, how it works, live examples, plans. */
export default function LandingPage() {
  const [items, setItems] = useState<Experience[] | null>(null);
  const signedIn = useAuthStore((s) => !!s.token);
  useEffect(() => { getShowcase().then(setItems, () => setItems([])); }, []);
  const start = signedIn ? '/dashboard/new' : '/signup';
  const demo = items?.[0];

  return (
    <div className="true-white min-h-screen paper text-[#1d2142]">
      {/* ── Hero ── */}
      <section className="sky relative overflow-hidden">
        <header className="max-w-6xl mx-auto px-5 pt-5 flex items-center justify-between gap-3">
          <Link to="/" className="manga-logo text-white text-2xl md:text-3xl">AR<span>Studio</span></Link>
          <nav className="flex items-center gap-2 md:gap-3" aria-label="Main">
            <a href="#how" className="hidden md:inline-flex"><Chip>How it works</Chip></a>
            <a href="#plans" className="hidden md:inline-flex"><Chip>Plans</Chip></a>
            {signedIn
              ? <Link to="/dashboard"><Button className="btn-red">Dashboard</Button></Link>
              : <><Link to="/login"><Button variant="outline">Sign in</Button></Link><Link to="/signup" className="hidden sm:block"><Button className="btn-red">Start free</Button></Link></>}
          </nav>
        </header>

        <div className="max-w-6xl mx-auto px-5 pt-12 md:pt-16 pb-16 md:pb-24 relative">
          <Pixel name="heart" px={7} className="absolute left-[4%] top-[8%] float-slow hidden md:block" style={{ '--r': '-8deg' } as CSSProperties} />
          <Pixel name="star" px={8} className="absolute right-[6%] top-[4%] float-fast" />
          <Pixel name="sparkle" px={5} className="absolute left-[38%] top-[2%] blink" />
          <Pixel name="sparkle" px={4} className="absolute right-[30%] top-[40%] blink" style={{ animationDelay: '-.5s' }} />

          <p className="text-center text-white/90 text-sm md:text-base">Web AR for things you print</p>
          <h1 className="pixel-title text-center mt-3 text-[13vw] md:text-[6.4rem]">
            <span className="block text-[#1d2142]">Print it.</span>
            <span className="block text-white [text-shadow:4px_4px_0_#1d2142]">Make it move.</span>
          </h1>

          <div className="relative mt-10 md:mt-14 max-w-3xl mx-auto">
            <Pixel name="robot" px={9} className="absolute -left-4 md:-left-24 -bottom-6 z-10 float-slow" style={{ '--r': '-6deg' } as CSSProperties} title="Pixel robot" />
            <Pixel name="block" px={8} className="absolute -right-3 md:-right-20 -top-8 z-10 float-fast" style={{ '--r': '10deg' } as CSSProperties} />
            <Handheld top="AR STUDIO · LIVE" bottom="POINT · TRACK · PLAY">
              <video src={DEMO_VIDEO} autoPlay muted loop playsInline className="w-full h-full object-cover" aria-label="A phone camera sees a printed card and a 3D robot appears standing on it" />
            </Handheld>
          </div>

          <div className="flex flex-wrap justify-center gap-4 mt-12">
            <Link to={start}><Button size="lg" className="btn-red">Create an experience</Button></Link>
            {demo && <Link to={`/x/${demo.slug}`}><Button size="lg" variant="outline">Try the live demo</Button></Link>}
          </div>
        </div>
        <Torn color={PAPER} seed={3} />
      </section>

      {/* ── How it works ── */}
      <section id="how" className="paper relative">
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-20">
          <h2 className="pixel-title text-center text-[#1d2142]">Three steps, no app</h2>
          <p className="text-center text-[#4b5070] mt-3">From a file on your laptop to a robot on a business card in about a minute.</p>
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            {STEPS.map((s, i) => (
              <div key={s.title} className="manga-panel bg-white p-6 relative" style={{ transform: `rotate(${[-1.2, 0.8, -0.6][i]}deg)` }}>
                <div className="flex items-start justify-between">
                  <span className="pixel-label text-xs text-[#e5383b]">Step {i + 1}</span>
                  <Pixel name={s.sprite} px={5} />
                </div>
                <h3 className="text-2xl mt-2">{s.title}</h3>
                <p className="text-[#4b5070] text-sm mt-2 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
        <Torn color={SAGE} seed={11} />
      </section>

      {/* ── Why ── */}
      <section className="sage relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-20 grid md:grid-cols-[1fr_1.1fr] gap-12 items-center">
          <div className="relative mx-auto">
            <div className="lcd w-64 md:w-72 aspect-square p-5 flex flex-col justify-between" style={{ transform: 'rotate(-3deg)' }}>
              <div className="flex justify-between text-[10px]"><span>SCAN 01</span><span className="blink">● REC</span></div>
              <div className="grid place-items-center"><Pixel name="robot" px={10} /></div>
              <div className="text-[10px] text-center">TARGET FOUND</div>
            </div>
            <Burst className="absolute -right-10 md:-right-24 -bottom-12" size={200}>"no app" = <br />nobody bounces <br />at an app store</Burst>
          </div>
          <div>
            <h2 className="pixel-title">One link. <br />Any phone.</h2>
            <p className="mt-5 leading-relaxed">Image tracking runs in the browser camera. Point a phone at the printed image and the model stands on it, follows it when the card moves, and fades out when it leaves the frame.</p>
            <p className="mt-4 leading-relaxed">Each experience gets its own link and QR code, so only its own image is matched: it starts fast and holds steady. A scan page puts all your images in one camera view.</p>
            <ul className="mt-6 grid grid-cols-2 gap-3 text-sm">
              {['Business cards', 'Posters', 'Packaging', 'Portfolios'].map((t) => <li key={t} className="flex items-center gap-2"><Pixel name="star" px={3} />{t}</li>)}
            </ul>
          </div>
        </div>
        <Torn color={SKY} seed={23} />
      </section>

      {/* ── Showcase ── */}
      {!!items?.length && (
        <section className="sky-flat relative">
          <div className="max-w-6xl mx-auto px-5 py-16 md:py-20">
            <h2 className="pixel-title text-center text-white [text-shadow:3px_3px_0_#1d2142]">Scan one of these</h2>
            <p className="text-center text-white/90 mt-3">Open an image on another screen, then open its viewer on your phone and point the camera at it.</p>
            <div className="flex flex-wrap justify-center gap-8 mt-12">
              {items.map((e, i) => (
                <Link key={e._id} to={`/x/${e.slug}`} className="sticker block w-56 transition-transform hover:-translate-y-1" style={{ transform: `rotate(${i % 2 ? 2 : -2}deg)` }}>
                  <img src={`${e.targetImageUrl}?tr=h-360`} alt={`${e.name} target image`} className="w-full aspect-square object-cover bg-[#eef0ea]" loading="lazy" />
                  <div className="pixel-label text-xs pt-2 pb-1 text-center truncate">{e.name}</div>
                </Link>
              ))}
            </div>
          </div>
          <Torn color={PAPER} seed={31} />
        </section>
      )}

      {/* ── Plans ── */}
      <section id="plans" className="paper">
        <div className="max-w-4xl mx-auto px-5 py-16 md:py-20">
          <h2 className="pixel-title text-center">Plans</h2>
          <div className="grid md:grid-cols-2 gap-8 mt-12">
            <div className="manga-panel bg-white p-7">
              <div className="flex items-center justify-between"><h3 className="text-2xl">Free</h3><Pixel name="heart" px={4} /></div>
              <p className="pixel-label text-3xl mt-3">₹0</p>
              <ul className="mt-5 space-y-2 text-sm">
                <li>{free.experiences} AR experience</li>
                <li>{free.scansPerMonth} scans a month</li>
                <li>{formatBytes(free.bandwidthPerMonth)} viewer bandwidth a month</li>
                <li>Images up to {formatBytes(free.bytes.target)}, models up to {formatBytes(free.bytes.model)}</li>
                <li>Share link, QR code and stats</li>
              </ul>
              <Link to={start} className="block mt-7"><Button className="btn-red w-full">Start free</Button></Link>
            </div>
            <div className="manga-panel sky-flat text-white p-7 ink-panel">
              <div className="flex items-center justify-between"><h3 className="text-2xl">Pro</h3><Pixel name="star" px={4} /></div>
              <p className="pixel-label text-3xl mt-3">On request</p>
              <ul className="mt-5 space-y-2 text-sm">
                <li>{PLANS.pro.experiences} AR experiences</li>
                <li>{PLANS.pro.scansPerMonth.toLocaleString()} scans a month</li>
                <li>{formatBytes(PLANS.pro.bandwidthPerMonth)} viewer bandwidth a month</li>
                <li>Models up to {formatBytes(PLANS.pro.bytes.model)}</li>
                <li>Upgraded by an admin from the dashboard</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <footer style={{ background: INK }} className="text-white/80">
        <div className="max-w-6xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <span className="manga-logo text-xl text-white">AR<span>Studio</span></span>
          <span className="pixel-label text-[10px]">Made with three.js + MindAR</span>
        </div>
      </footer>
    </div>
  );
}
