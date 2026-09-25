import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type DueFilter,
  type Project,
  type TaskFilters,
} from '@taskmaster/shared';
import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Feedback';
import { Menu, MenuCheckItem, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { cn } from '@/lib/cn';

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'week', label: 'Due in the next 7 days' },
  { value: 'none', label: 'No due date' },
];

function toggle<T>(list: T[] | undefined, value: T, on: boolean): T[] {
  const set = new Set(list ?? []);
  if (on) set.add(value);
  else set.delete(value);
  return [...set];
}

function FilterButton({
  label,
  count,
  children,
}: {
  label: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          className={cn(
            'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-[13px] transition-colors',
            count
              ? 'border-accent/40 bg-accent-soft text-fg'
              : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
          )}
        >
          {label}
          {count ? (
            <span className="rounded bg-accent px-1 text-[11px] font-medium leading-4 text-accent-fg">
              {count}
            </span>
          ) : null}
          <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden />
        </button>
      </MenuTrigger>
      <MenuContent>{children}</MenuContent>
    </Menu>
  );
}

interface Props {
  filters: TaskFilters;
  onChange: (patch: Partial<TaskFilters>) => void;
  onClear: () => void;
  activeCount: number;
  project?: Project;
  /** Hide the status filter (the board already groups by status). */
  hideStatus?: boolean;
  resultCount?: number;
  children?: ReactNode;
}

export function TaskFilterBar({
  filters,
  onChange,
  onClear,
  activeCount,
  project,
  hideStatus,
  resultCount,
  children,
}: Props) {
  const [q, setQ] = useState(filters.q ?? '');
  useEffect(() => setQ(filters.q ?? ''), [filters.q]);

  // Debounce search input into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.q ?? '') !== q.trim()) onChange({ q: q.trim() || undefined });
    }, 250);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-64">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle"
          aria-hidden
        />
        <input
          id="task-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setQ('');
              e.currentTarget.blur();
            }
          }}
          placeholder="Search tasks"
          aria-label="Search tasks"
          className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-8 text-sm placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25 focus-visible:ring-offset-0 [&::-webkit-search-cancel-button]:hidden"
        />
        <span className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 sm:block">
          <Kbd>/</Kbd>
        </span>
      </div>

      <div className="-mx-1 flex max-w-full items-center gap-2 overflow-x-auto px-1 pb-0.5 scrollbar-thin">
        {!hideStatus && (
          <FilterButton label="Status" count={filters.status?.length}>
            {TASK_STATUSES.map((s) => (
              <MenuCheckItem
                key={s}
                checked={filters.status?.includes(s) ?? false}
                onCheckedChange={(on) => onChange({ status: toggle(filters.status, s, on) })}
              >
                <StatusIcon status={s} /> {STATUS_LABELS[s]}
              </MenuCheckItem>
            ))}
          </FilterButton>
        )}
        <FilterButton label="Priority" count={filters.priority?.length}>
          {[...TASK_PRIORITIES].reverse().map((p) => (
            <MenuCheckItem
              key={p}
              checked={filters.priority?.includes(p) ?? false}
              onCheckedChange={(on) => onChange({ priority: toggle(filters.priority, p, on) })}
            >
              <PriorityIcon priority={p} /> {PRIORITY_LABELS[p]}
            </MenuCheckItem>
          ))}
        </FilterButton>
        {project && (
          <FilterButton label="Assignee" count={filters.assignee?.length}>
            <MenuCheckItem
              checked={filters.assignee?.includes('me') ?? false}
              onCheckedChange={(on) => onChange({ assignee: toggle(filters.assignee, 'me', on) })}
            >
              Assigned to me
            </MenuCheckItem>
            <MenuCheckItem
              checked={filters.assignee?.includes('unassigned') ?? false}
              onCheckedChange={(on) =>
                onChange({ assignee: toggle(filters.assignee, 'unassigned', on) })
              }
            >
              <Avatar user={null} size="xs" /> Unassigned
            </MenuCheckItem>
            {project.members.map((m) => (
              <MenuCheckItem
                key={m.user.id}
                checked={filters.assignee?.includes(m.user.id) ?? false}
                onCheckedChange={(on) =>
                  onChange({ assignee: toggle(filters.assignee, m.user.id, on) })
                }
              >
                <Avatar user={m.user} size="xs" /> {m.user.name}
              </MenuCheckItem>
            ))}
          </FilterButton>
        )}
        {project && (
          <FilterButton label="Labels" count={filters.label?.length}>
            {project.labels.map((l) => (
              <MenuCheckItem
                key={l.id}
                checked={filters.label?.includes(l.id) ?? false}
                onCheckedChange={(on) => onChange({ label: toggle(filters.label, l.id, on) })}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: l.color }}
                  aria-hidden
                />{' '}
                {l.name}
              </MenuCheckItem>
            ))}
          </FilterButton>
        )}
        <FilterButton
          label={filters.due ? DUE_OPTIONS.find((d) => d.value === filters.due)!.label : 'Due date'}
          count={filters.due ? 1 : 0}
        >
          {DUE_OPTIONS.map((d) => (
            <MenuItem
              key={d.value}
              onSelect={() => onChange({ due: filters.due === d.value ? undefined : d.value })}
            >
              {d.label}
              {filters.due === d.value && (
                <X className="ml-auto h-3.5 w-3.5 text-fg-subtle" aria-label="Remove" />
              )}
            </MenuItem>
          ))}
        </FilterButton>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onClear} className="shrink-0">
            <X className="h-3.5 w-3.5" aria-hidden /> Clear
          </Button>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        {resultCount !== undefined && (
          <span className="text-xs tabular-nums text-fg-subtle" aria-live="polite">
            {resultCount} {resultCount === 1 ? 'task' : 'tasks'}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
