import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Full-page loading / not-found message in the manga style. */
export default function StatusScreen({ title, text, loading }: { title?: string; text?: string; loading?: boolean }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      {loading ? (
        <Loader2 className="w-10 h-10 animate-spin" aria-label="Loading" />
      ) : (
        <div className="manga-panel bg-card p-8 max-w-md text-center space-y-3">
          <h3 className="text-3xl">{title}</h3>
          {text && <p className="text-zinc-400">{text}</p>}
          <Link to="/" className="manga-btn inline-block bg-primary text-primary-foreground px-4 py-2">Home</Link>
        </div>
      )}
    </div>
  );
}
