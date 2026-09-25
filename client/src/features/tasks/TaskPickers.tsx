import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Label,
  type ProjectMember,
  type TaskPriority,
  type TaskStatus,
} from '@taskmaster/shared';
import { Check, ChevronDown, Tag } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { LabelChip, PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import {
  Menu,
  MenuCheckItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuTrigger,
} from '@/components/ui/Menu';
import { cn } from '@/lib/cn';

/** Compact button used as the trigger for property pickers. */
export const PickerButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; bare?: boolean }
>(function PickerButton({ children, className, bare, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'inline-flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm text-fg transition-colors',
        bare
          ? 'hover:bg-subtle'
          : 'border border-line bg-surface hover:border-line-strong hover:bg-subtle',
        'disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    >
      {children}
      {!bare && <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-hidden />}
    </button>
  );
});

const Tick = ({ on }: { on: boolean }) => (
  <Check className={cn('ml-auto h-4 w-4 text-accent', !on && 'invisible')} aria-hidden />
);

export function StatusPicker({
  value,
  onChange,
  bare,
  label = 'Status',
}: {
  value: TaskStatus;
  onChange: (s: TaskStatus) => void;
  bare?: boolean;
  label?: string;
}) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <PickerButton bare={bare} aria-label={`${label}: ${STATUS_LABELS[value]}`}>
          <StatusIcon status={value} />
          <span className="truncate">{STATUS_LABELS[value]}</span>
        </PickerButton>
      </MenuTrigger>
      <MenuContent>
        {TASK_STATUSES.map((s) => (
          <MenuItem key={s} onSelect={() => onChange(s)}>
            <StatusIcon status={s} />
            {STATUS_LABELS[s]}
            <Tick on={s === value} />
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function PriorityPicker({
  value,
  onChange,
  bare,
}: {
  value: TaskPriority;
  onChange: (p: TaskPriority) => void;
  bare?: boolean;
}) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <PickerButton bare={bare} aria-label={`Priority: ${PRIORITY_LABELS[value]}`}>
          <PriorityIcon priority={value} />
          <span className="truncate">{PRIORITY_LABELS[value]}</span>
        </PickerButton>
      </MenuTrigger>
      <MenuContent>
        {[...TASK_PRIORITIES].reverse().map((p) => (
          <MenuItem key={p} onSelect={() => onChange(p)}>
            <PriorityIcon priority={p} />
            {PRIORITY_LABELS[p]}
            <Tick on={p === value} />
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function AssigneePicker({
  value,
  members,
  onChange,
  bare,
}: {
  value: string | null;
  members: ProjectMember[];
  onChange: (userId: string | null) => void;
  bare?: boolean;
}) {
  const current = members.find((m) => m.user.id === value)?.user ?? null;
  return (
    <Menu>
      <MenuTrigger asChild>
        <PickerButton bare={bare} aria-label={`Assignee: ${current?.name ?? 'Unassigned'}`}>
          <Avatar user={current} size="xs" />
          <span className={cn('truncate', !current && 'text-fg-muted')}>
            {current?.name ?? 'Unassigned'}
          </span>
        </PickerButton>
      </MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={() => onChange(null)}>
          <Avatar user={null} size="xs" />
          Unassigned
          <Tick on={value === null} />
        </MenuItem>
        {members.map((m) => (
          <MenuItem key={m.user.id} onSelect={() => onChange(m.user.id)}>
            <Avatar user={m.user} size="xs" />
            <span className="truncate">{m.user.name}</span>
            <Tick on={m.user.id === value} />
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function LabelsPicker({
  value,
  labels,
  onChange,
  bare,
}: {
  value: string[];
  labels: Label[];
  onChange: (ids: string[]) => void;
  bare?: boolean;
}) {
  const selected = labels.filter((l) => value.includes(l.id));
  return (
    <Menu>
      <MenuTrigger asChild>
        <PickerButton bare={bare} aria-label="Labels" className="h-auto min-h-8 flex-wrap py-1">
          {selected.length ? (
            <span className="flex flex-wrap gap-1">
              {selected.map((l) => (
                <LabelChip key={l.id} label={l} />
              ))}
            </span>
          ) : (
            <>
              <Tag className="h-3.5 w-3.5 text-fg-subtle" aria-hidden />
              <span className="text-fg-muted">Add labels</span>
            </>
          )}
        </PickerButton>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>Labels</MenuLabel>
        {labels.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-fg-muted">No labels in this project.</p>
        )}
        {labels.map((l) => (
          <MenuCheckItem
            key={l.id}
            checked={value.includes(l.id)}
            onCheckedChange={(on) =>
              onChange(on ? [...value, l.id] : value.filter((v) => v !== l.id))
            }
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: l.color }}
              aria-hidden
            />
            {l.name}
          </MenuCheckItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
