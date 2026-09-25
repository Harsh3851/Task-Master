import * as DM from '@radix-ui/react-dropdown-menu';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;

export function MenuContent({
  children,
  align = 'start',
  className,
}: {
  children: ReactNode;
  align?: 'start' | 'end' | 'center';
  className?: string;
}) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={6}
        collisionPadding={8}
        className={cn(
          'z-50 max-h-[min(360px,var(--radix-dropdown-menu-content-available-height))] min-w-[200px] overflow-y-auto',
          'rounded-lg border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-zoom-in scrollbar-thin',
          className,
        )}
      >
        {children}
      </DM.Content>
    </DM.Portal>
  );
}

const itemClass =
  'relative flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm text-fg outline-none ' +
  'data-[highlighted]:bg-subtle data-[disabled]:pointer-events-none data-[disabled]:opacity-50';

export function MenuItem({
  children,
  onSelect,
  danger,
  disabled,
}: {
  children: ReactNode;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <DM.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(itemClass, danger && 'text-danger')}
    >
      {children}
    </DM.Item>
  );
}

export function MenuCheckItem({
  children,
  checked,
  onCheckedChange,
}: {
  children: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <DM.CheckboxItem
      checked={checked}
      onCheckedChange={onCheckedChange}
      onSelect={(e) => e.preventDefault()}
      className={cn(itemClass, 'pr-8')}
    >
      {children}
      <DM.ItemIndicator className="absolute right-2">
        <Check className="h-4 w-4 text-accent" />
      </DM.ItemIndicator>
    </DM.CheckboxItem>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <DM.Label className="px-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wide text-fg-subtle">
      {children}
    </DM.Label>
  );
}

export const MenuSeparator = () => <DM.Separator className="my-1 h-px bg-line" />;
