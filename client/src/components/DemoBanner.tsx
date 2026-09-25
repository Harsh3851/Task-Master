import { Info } from 'lucide-react';
import { config } from '@/config';

/** Unobtrusive notice shown when the app runs without a backend (GitHub Pages). */
export function DemoBanner() {
  if (config.mode !== 'demo') return null;
  return (
    <div className="flex items-center justify-center gap-2 border-b border-line bg-accent-soft px-4 py-1.5 text-center text-xs text-fg-muted">
      <Info className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:block" aria-hidden />
      <p>
        Demo mode — data is stored in your browser. Run locally for the full Node.js + MongoDB
        backend.{' '}
        <a
          href={config.readmeUrl}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-accent underline-offset-2 hover:underline"
        >
          Read the README
        </a>
      </p>
    </div>
  );
}
