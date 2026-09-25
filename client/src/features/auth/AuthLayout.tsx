import { BarChart3, KanbanSquare, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { DemoBanner } from '@/components/DemoBanner';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';

const points = [
  {
    icon: KanbanSquare,
    title: 'Boards that keep up',
    text: 'Drag tasks across a Kanban board with instant, optimistic updates.',
  },
  {
    icon: BarChart3,
    title: 'Know where things stand',
    text: 'Overdue work, weekly throughput and team workload at a glance.',
  },
  {
    icon: ShieldCheck,
    title: 'Built for teams',
    text: 'Project roles, a full activity history and secure token-based auth.',
  },
];

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      <DemoBanner />
      <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:radial-gradient(rgb(var(--line-strong))_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          />
          <Logo className="relative" />
          <div className="relative max-w-md">
            <h2 className="text-3xl font-semibold leading-tight tracking-tight">
              Plan, track and ship work with your team.
            </h2>
            <ul className="mt-10 space-y-6">
              {points.map(({ icon: Icon, title: t, text }) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{t}</p>
                    <p className="mt-0.5 text-sm text-fg-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-fg-subtle">
            React · Node.js · Express · MongoDB · TypeScript
          </p>
        </aside>
        <main className="flex flex-col px-4 py-6 sm:px-8">
          <div className="flex items-center justify-between lg:justify-end">
            <Logo className="lg:hidden" />
            <ThemeToggle />
          </div>
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-fg-muted">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
