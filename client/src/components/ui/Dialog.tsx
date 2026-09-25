import * as RD from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const Dialog = RD.Root;
export const DialogTrigger = RD.Trigger;
export const DialogClose = RD.Close;

interface ContentProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  hideTitle?: boolean;
}

/** Centered modal dialog (focus-trapped, Esc to close, labelled for screen readers). */
export function DialogContent({
  title,
  description,
  children,
  className,
  hideTitle,
}: ContentProps) {
  return (
    <RD.Portal>
      <RD.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
      <RD.Content
        className={cn(
          'fixed left-1/2 top-[8vh] z-50 max-h-[84vh] w-[calc(100vw-24px)] max-w-lg -translate-x-1/2 overflow-y-auto',
          'rounded-xl border border-line bg-surface p-5 shadow-pop data-[state=open]:animate-zoom-in scrollbar-thin',
          className,
        )}
        {...(!description ? { 'aria-describedby': undefined } : {})}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className={cn(hideTitle && 'sr-only')}>
            <RD.Title className="text-base font-semibold">{title}</RD.Title>
            {description && (
              <RD.Description className="mt-1 text-sm text-fg-muted">{description}</RD.Description>
            )}
          </div>
          <RD.Close
            className="-mr-1 -mt-1 rounded-md p-1.5 text-fg-subtle hover:bg-subtle hover:text-fg"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </RD.Close>
        </div>
        {children}
      </RD.Content>
    </RD.Portal>
  );
}

/** Right-hand side panel, full width on small screens. */
export function SheetContent({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RD.Portal>
      <RD.Overlay className="fixed inset-0 z-40 bg-slate-950/30 data-[state=open]:animate-fade-in" />
      <RD.Content
        aria-describedby={undefined}
        tabIndex={-1}
        // Focus the panel itself rather than its first button, so no stray focus ring appears.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
        className={cn(
          'fixed inset-y-0 right-0 z-40 flex w-full max-w-[720px] flex-col border-l border-line bg-surface shadow-pop',
          'data-[state=open]:animate-slide-in-right focus:outline-none',
          className,
        )}
      >
        <RD.Title className="sr-only">{title}</RD.Title>
        {children}
      </RD.Content>
    </RD.Portal>
  );
}
