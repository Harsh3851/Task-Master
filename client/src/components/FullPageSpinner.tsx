import { Loader2 } from 'lucide-react';

export function FullPageSpinner() {
  return (
    <div
      className="flex h-full min-h-[50vh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-5 w-5 animate-spin text-fg-subtle" aria-hidden />
      <span className="sr-only">Loading</span>
    </div>
  );
}
