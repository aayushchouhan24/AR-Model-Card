import { Link } from 'react-router-dom';
import { Pixel } from './retro';

/** Full-page loading / not-found / limit message. */
export default function StatusScreen({ title, text, loading }: { title?: string; text?: string; loading?: boolean }) {
  return (
    <div className="true-white sky min-h-screen flex items-center justify-center p-6">
      {loading ? (
        <div className="text-center" role="status">
          <Pixel name="robot" px={8} className="float-fast mx-auto" />
          <p className="pixel-label text-white text-xs mt-4">Loading<span className="blink">_</span></p>
        </div>
      ) : (
        <div className="manga-panel bg-[#fbfaf5] text-[#1d2142] p-8 max-w-md text-center space-y-4">
          <Pixel name={title === 'Limit reached' ? 'cartridge' : 'heart'} px={6} className="mx-auto" />
          <h3 className="text-3xl">{title}</h3>
          {text && <p className="text-[#4b5070]">{text}</p>}
          <Link to="/" className="manga-btn btn-red inline-block px-4 py-2">Home</Link>
        </div>
      )}
    </div>
  );
}
