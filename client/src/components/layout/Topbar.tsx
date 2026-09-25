import { LogOut, Menu as MenuIcon, Plus, RotateCcw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthContext';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu';
import { config } from '@/config';
import { data } from '@/data';
import { useShell } from './AppShell';

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const { openCreateTask } = useShell();
  const qc = useQueryClient();

  const resetDemo = async () => {
    await data.resetDemo?.();
    await qc.invalidateQueries();
    toast.success('Demo data restored');
  };

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface/80 px-3 backdrop-blur sm:px-4">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenu}
        aria-label="Open navigation"
      >
        <MenuIcon className="h-5 w-5" />
      </Button>
      <Logo className="lg:hidden" withText={false} />
      <div className="ml-auto flex items-center gap-1.5">
        <Button size="sm" onClick={() => openCreateTask()} data-testid="new-task">
          <Plus className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">New task</span>
          <span className="sr-only sm:hidden">New task</span>
          <span
            className="ml-1 hidden rounded bg-white/20 px-1 text-[11px] leading-4 md:inline"
            aria-hidden
          >
            C
          </span>
        </Button>
        <ThemeToggle />
        <Menu>
          <MenuTrigger asChild>
            <button
              className="rounded-full p-0.5 hover:ring-2 hover:ring-line"
              aria-label="Account menu"
            >
              <Avatar user={user} size="md" />
            </button>
          </MenuTrigger>
          <MenuContent align="end" className="w-64">
            <div className="px-2 py-2">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-fg-muted">{user?.email}</p>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-subtle px-2 py-0.5 text-[11px] text-fg-muted">
                <span
                  className={
                    config.mode === 'api'
                      ? 'h-1.5 w-1.5 rounded-full bg-success'
                      : 'h-1.5 w-1.5 rounded-full bg-warning'
                  }
                />
                {config.mode === 'api' ? 'Connected to API' : 'Demo mode (browser storage)'}
              </p>
            </div>
            <MenuSeparator />
            {config.mode === 'demo' && (
              <MenuItem onSelect={resetDemo}>
                <RotateCcw className="h-4 w-4 text-fg-muted" aria-hidden />
                Reset demo data
              </MenuItem>
            )}
            <MenuItem onSelect={() => void logout()}>
              <LogOut className="h-4 w-4 text-fg-muted" aria-hidden />
              Sign out
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </header>
  );
}
