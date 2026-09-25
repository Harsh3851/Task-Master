import type { UserSummary } from '@taskmaster/shared';
import { cn } from '@/lib/cn';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

const sizes = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

export function Avatar({
  user,
  size = 'sm',
  className,
}: {
  user: Pick<UserSummary, 'name' | 'avatarColor'> | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  if (!user) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-fg-subtle',
          sizes[size],
          className,
        )}
        aria-label="Unassigned"
        title="Unassigned"
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-surface',
        sizes[size],
        className,
      )}
      style={{ backgroundColor: user.avatarColor }}
      title={user.name}
      aria-label={user.name}
    >
      {initials(user.name)}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }: { users: UserSummary[]; max?: number }) {
  const shown = users.slice(0, max);
  return (
    <div className="flex -space-x-1.5">
      {shown.map((u) => (
        <Avatar key={u.id} user={u} size="sm" />
      ))}
      {users.length > max && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-fg-muted ring-2 ring-surface">
          +{users.length - max}
        </span>
      )}
    </div>
  );
}
