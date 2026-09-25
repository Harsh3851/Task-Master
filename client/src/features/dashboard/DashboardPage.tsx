import {
  formatDate,
  STATUS_LABELS,
  TASK_STATUSES,
  type Dashboard,
  type Project,
} from '@taskmaster/shared';
import {
  Activity as ActivityIcon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleDot,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';
import { STATUS_COLORS, StatusIcon } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ActivityItem } from '@/features/tasks/ActivityItem';
import { useDashboard } from '@/hooks/queries';
import { cn } from '@/lib/cn';

const SERIES = {
  created: { label: 'Created', color: 'var(--chart-1)' },
  completed: { label: 'Completed', color: 'var(--chart-2)' },
  inProgress: { label: 'In progress / review', color: 'var(--chart-1)' },
  queued: { label: 'Not started', color: 'var(--chart-2)' },
};

export default function DashboardPage({ project }: { project: Project }) {
  const { data, isPending, isError, refetch } = useDashboard(project.id);

  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (isPending) return <DashboardSkeleton />;

  return (
    <div className="space-y-4 px-4 pb-10 sm:px-6" data-testid="dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Open tasks"
          value={data.open}
          sub={`${data.total} total`}
          icon={CircleDot}
        />
        <StatTile
          label="Overdue"
          value={data.overdue}
          sub={data.overdue ? 'Needs attention' : 'All on track'}
          icon={AlertTriangle}
          tone={data.overdue ? 'danger' : undefined}
          to={`/p/${project.id}/list?due=overdue`}
        />
        <StatTile
          label="Due this week"
          value={data.dueThisWeek}
          sub="Next 7 days"
          icon={CalendarClock}
          to={`/p/${project.id}/list?due=week`}
        />
        <StatTile
          label="Completed"
          value={data.completedThisWeek}
          sub="Last 7 days"
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Completion trend" subtitle="Tasks created and completed per day, last 14 days">
          <TrendChart data={data} />
        </Card>
        <Card title="By status" subtitle={`${data.total} tasks in ${project.name}`}>
          <StatusBreakdown data={data} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Workload by assignee" subtitle="Open tasks per person">
          <Workload data={data} />
        </Card>
        <Card title="Recent activity" subtitle="Latest changes in this project">
          {data.recentActivity.length ? (
            <ul className="-my-2 divide-y divide-line">
              {data.recentActivity.slice(0, 7).map((a) => (
                <ActivityItem key={a.id} activity={a} showTask />
              ))}
            </ul>
          ) : (
            <EmptyState icon={ActivityIcon} title="No activity yet" className="py-8" />
          )}
        </Card>
      </div>
    </div>
  );
}

function Card({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5',
        className,
      )}
      aria-label={title}
    >
      <header className="mb-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-fg-muted">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function StatTile({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  to,
}: {
  label: string;
  value: number;
  sub: string;
  icon: typeof CircleDot;
  tone?: 'danger' | 'success';
  to?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-fg-muted">{label}</span>
        <Icon
          className={cn(
            'h-4 w-4 text-fg-subtle',
            tone === 'danger' && 'text-danger',
            tone === 'success' && 'text-success',
          )}
          aria-hidden
        />
      </div>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-fg-subtle">{sub}</p>
    </>
  );
  const cls = 'block rounded-xl border border-line bg-surface p-4 shadow-card';
  return to ? (
    <Link to={to} className={cn(cls, 'transition-colors hover:border-line-strong')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const axisTick = { fontSize: 11, fill: 'rgb(var(--fg-subtle))' };

function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
}: TooltipProps<number, string> & { labelFormatter?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium text-fg">
        {labelFormatter ? labelFormatter(String(label)) : label}
      </p>
      {payload.map((p) => (
        <p key={p.dataKey as string} className="flex items-center gap-2 text-fg-muted">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} aria-hidden />
          {p.name}
          <span className="ml-auto pl-3 font-medium tabular-nums text-fg">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

function LegendRow({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-4 text-xs text-fg-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-2 w-3 rounded-sm" style={{ backgroundColor: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function TrendChart({ data }: { data: Dashboard }) {
  const shortDate = (iso: string) => formatDate(iso).slice(0, 5);
  const totalCreated = data.trend.reduce((s, p) => s + p.created, 0);
  const totalCompleted = data.trend.reduce((s, p) => s + p.completed, 0);
  return (
    <figure>
      <div
        className="h-56"
        role="img"
        aria-label={`Line chart: ${totalCreated} tasks created and ${totalCompleted} completed in the last 14 days`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.trend} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              allowDecimals={false}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              content={<ChartTooltip labelFormatter={(l) => formatDate(l)} />}
              cursor={{ stroke: 'rgb(var(--line-strong))', strokeWidth: 1 }}
            />
            {(['created', 'completed'] as const).map((key) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={SERIES[key].label}
                stroke={SERIES[key].color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'rgb(var(--surface))' }}
                animationDuration={500}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <LegendRow
        items={[
          { label: `${SERIES.created.label} (${totalCreated})`, color: SERIES.created.color },
          { label: `${SERIES.completed.label} (${totalCompleted})`, color: SERIES.completed.color },
        ]}
      />
    </figure>
  );
}

function StatusBreakdown({ data }: { data: Dashboard }) {
  const max = Math.max(1, ...TASK_STATUSES.map((s) => data.byStatus[s]));
  return (
    <ul className="space-y-3">
      {TASK_STATUSES.map((s) => {
        const count = data.byStatus[s];
        const pct = data.total ? Math.round((count / data.total) * 100) : 0;
        return (
          <li key={s} title={`${STATUS_LABELS[s]}: ${count} tasks (${pct}%)`}>
            <div className="mb-1 flex items-center gap-2 text-[13px]">
              <StatusIcon status={s} />
              <span>{STATUS_LABELS[s]}</span>
              <span className="ml-auto tabular-nums text-fg-muted">
                {count} <span className="text-fg-subtle">· {pct}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${(count / max) * 100}%`, backgroundColor: STATUS_COLORS[s] }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Workload({ data }: { data: Dashboard }) {
  const rows = data.workload
    .filter((w) => w.open > 0 || w.done > 0)
    .map((w) => ({
      name: w.user?.name ?? 'Unassigned',
      user: w.user,
      inProgress: w.inProgress,
      queued: w.open - w.inProgress,
      open: w.open,
      done: w.done,
      points: w.points,
    }));
  if (!rows.length)
    return <EmptyState icon={CircleDot} title="No assigned work yet" className="py-8" />;
  return (
    <figure className="grid gap-4 md:grid-cols-[1fr_200px]">
      <div className="min-w-0">
        <div
          style={{ height: rows.length * 40 + 16 }}
          role="img"
          aria-label="Stacked bar chart of open tasks per assignee"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
              barCategoryGap={10}
            >
              <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                width={96}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(var(--subtle))' }} />
              <Bar
                dataKey="inProgress"
                name={SERIES.inProgress.label}
                stackId="open"
                animationDuration={500}
                fill={SERIES.inProgress.color}
                stroke="rgb(var(--surface))"
                strokeWidth={2}
              />
              <Bar
                dataKey="queued"
                name={SERIES.queued.label}
                stackId="open"
                animationDuration={500}
                fill={SERIES.queued.color}
                stroke="rgb(var(--surface))"
                strokeWidth={2}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <LegendRow items={[SERIES.inProgress, SERIES.queued]} />
      </div>
      <table className="self-start text-xs">
        <caption className="sr-only">Workload table</caption>
        <thead className="text-left text-fg-subtle">
          <tr>
            <th className="pb-1.5 font-medium">Person</th>
            <th className="pb-1.5 text-right font-medium">Open</th>
            <th className="pb-1.5 text-right font-medium">Pts</th>
            <th className="pb-1.5 text-right font-medium">Done</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="py-1 pr-2">
                <span className="flex items-center gap-1.5">
                  <Avatar user={r.user} size="xs" />
                  <span className="truncate">{r.name.split(' ')[0]}</span>
                </span>
              </td>
              <td className="py-1 text-right tabular-nums">{r.open}</td>
              <td className="py-1 text-right tabular-nums text-fg-muted">{r.points}</td>
              <td className="py-1 text-right tabular-nums text-fg-muted">{r.done}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4 px-4 sm:px-6" aria-busy>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[104px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
