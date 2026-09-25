import { cn } from '@/lib/cn';

export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="8" fill="rgb(var(--accent))" />
        <path
          d="M9 16.5l4.5 4.5L23 11.5"
          fill="none"
          stroke="rgb(var(--accent-fg))"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withText && <span className="text-[15px] font-semibold tracking-tight">Task Master</span>}
    </span>
  );
}
