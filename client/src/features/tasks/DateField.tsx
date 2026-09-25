import { formatDate } from '@taskmaster/shared';
import { CalendarDays, X } from 'lucide-react';
import { useId, useRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Date picker that always displays DD-MM-YYYY regardless of browser locale.
 * A transparent native `<input type="date">` sits on top, so the platform's
 * accessible date picker (and keyboard entry) is still used.
 */
export function DateField({
  value,
  onChange,
  label = 'Due date',
  placeholder = 'No due date',
  tone,
  bare,
  id: idProp,
}: {
  value: string | null;
  onChange: (iso: string | null) => void;
  label?: string;
  placeholder?: string;
  tone?: 'danger' | 'warning';
  bare?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      className={cn(
        'group relative inline-flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-sm transition-colors',
        bare ? 'hover:bg-subtle' : 'w-full border border-line bg-surface hover:border-line-strong',
        'focus-within:ring-2 focus-within:ring-accent/40',
      )}
    >
      <CalendarDays
        className={cn(
          'h-3.5 w-3.5 shrink-0',
          tone === 'danger'
            ? 'text-danger'
            : tone === 'warning'
              ? 'text-warning'
              : 'text-fg-subtle',
        )}
        aria-hidden
      />
      <span
        className={cn(
          'truncate tabular-nums',
          !value && 'text-fg-muted',
          tone === 'danger' && 'text-danger',
          tone === 'warning' && 'text-warning',
        )}
        aria-hidden
      >
        {value ? formatDate(value) : placeholder}
      </span>
      <input
        ref={input}
        id={id}
        type="date"
        aria-label={`${label}${value ? `, ${formatDate(value)}` : ''}`}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {
            /* not supported: native focus behaviour applies */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="relative z-10 ml-auto rounded p-0.5 text-fg-subtle opacity-0 hover:bg-muted hover:text-fg focus:opacity-100 group-hover:opacity-100"
          aria-label={`Clear ${label.toLowerCase()}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
