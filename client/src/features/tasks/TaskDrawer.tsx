import * as RD from '@radix-ui/react-dialog';
import {
  daysUntil,
  formatDate,
  formatDateTime,
  type ChecklistItem,
  type Project,
  type Task,
  type UpdateTaskInput,
} from '@taskmaster/shared';
import { Link2, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthContext';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { SheetContent } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Input, Textarea } from '@/components/ui/Input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import {
  useAddComment,
  useComments,
  useDeleteComment,
  useDeleteTask,
  useProject,
  useTask,
  useTaskActivity,
  useUpdateTask,
} from '@/hooks/queries';
import { useTaskDrawer } from '@/hooks/useTaskDrawer';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/relative';
import { ActivityItem } from './ActivityItem';
import { DateField } from './DateField';
import { Markdown } from './Markdown';
import { AssigneePicker, LabelsPicker, PriorityPicker, StatusPicker } from './TaskPickers';

/** Task detail panel, opened from anywhere via `?task=<id>`. */
export function TaskDrawer() {
  const { taskId, close } = useTaskDrawer();
  return (
    <RD.Root open={Boolean(taskId)} onOpenChange={(open) => !open && close()}>
      {taskId && (
        <SheetContent title="Task details">
          <TaskDetail taskId={taskId} onClose={close} />
        </SheetContent>
      )}
    </RD.Root>
  );
}

function TaskDetail({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { data: task, isPending, isError, error, refetch } = useTask(taskId);
  const { data: project } = useProject(task?.projectId);

  if (isPending) {
    return (
      <div className="space-y-4 p-6" aria-busy>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError || !task) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex justify-end p-3">
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <ErrorState
          message={error instanceof Error ? error.message : 'Task not found'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }
  return <TaskDetailBody task={task} project={project} onClose={onClose} />;
}

function TaskDetailBody({
  task,
  project,
  onClose,
}: {
  task: Task;
  project?: Project;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const [tab, setTab] = useState<'comments' | 'activity'>('comments');

  const save = (patch: UpdateTaskInput, optimistic: Partial<Task> = {}) =>
    update.mutate({ task, patch, optimistic });

  const canDelete = project?.myRole === 'owner' || task.reporter.id === user?.id;
  const dueIn = task.dueDate ? daysUntil(task.dueDate) : null;
  const dueTone =
    task.status !== 'done' && dueIn !== null
      ? dueIn < 0
        ? 'danger'
        : dueIn <= 1
          ? 'warning'
          : undefined
      : undefined;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="task-drawer">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
        <span className="inline-flex items-center gap-2 text-sm text-fg-muted">
          {project && (
            <span
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: project.color }}
              aria-hidden
            />
          )}
          <span className="hidden sm:inline">{project?.name}</span>
          <span className="hidden text-fg-subtle sm:inline">/</span>
          <span className="font-medium text-fg">{task.key}</span>
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={copyLink}
            aria-label="Copy link to task"
            title="Copy link"
          >
            <Link2 className="h-4 w-4" />
          </Button>
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More actions">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                danger
                disabled={!canDelete}
                onSelect={() => {
                  if (window.confirm(`Delete ${task.key}? This cannot be undone.`)) {
                    remove.mutate(task, { onSuccess: onClose });
                  }
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                {canDelete ? 'Delete task' : 'Only owners or the reporter can delete'}
              </MenuItem>
            </MenuContent>
          </Menu>
          <RD.Close asChild>
            <Button variant="ghost" size="icon" aria-label="Close task panel">
              <X className="h-4 w-4" />
            </Button>
          </RD.Close>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        <div className="grid gap-8 px-4 py-5 sm:px-6 md:grid-cols-[1fr_220px]">
          <div className="min-w-0 space-y-6">
            <EditableTitle
              key={task.id + task.title}
              title={task.title}
              onSave={(title) => save({ title }, { title })}
            />
            <Description
              key={task.id}
              value={task.description}
              onSave={(description) => save({ description }, { description })}
            />
            <Checklist
              items={task.checklist}
              onChange={(checklist) => save({ checklist }, { checklist })}
            />

            <section>
              <div
                role="tablist"
                aria-label="Task history"
                className="mb-2 flex gap-1 border-b border-line"
              >
                {(['comments', 'activity'] as const).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={cn(
                      '-mb-px border-b-2 px-2.5 py-2 text-sm capitalize transition-colors',
                      tab === t
                        ? 'border-accent font-medium text-fg'
                        : 'border-transparent text-fg-muted hover:text-fg',
                    )}
                  >
                    {t}
                    {t === 'comments' && task.commentCount > 0 && (
                      <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[11px] tabular-nums">
                        {task.commentCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div role="tabpanel">
                {tab === 'comments' ? (
                  <Comments task={task} project={project} />
                ) : (
                  <TaskActivity taskId={task.id} />
                )}
              </div>
            </section>
          </div>

          <aside aria-label="Task properties" className="space-y-1 md:order-none">
            <Prop label="Status">
              <StatusPicker
                bare
                value={task.status}
                onChange={(status) => save({ status }, { status })}
              />
            </Prop>
            <Prop label="Priority">
              <PriorityPicker
                bare
                value={task.priority}
                onChange={(priority) => save({ priority }, { priority })}
              />
            </Prop>
            <Prop label="Assignee">
              <AssigneePicker
                bare
                value={task.assignee?.id ?? null}
                members={project?.members ?? []}
                onChange={(id) =>
                  save(
                    { assigneeId: id },
                    { assignee: project?.members.find((m) => m.user.id === id)?.user ?? null },
                  )
                }
              />
            </Prop>
            <Prop label="Due date">
              <DateField
                bare
                value={task.dueDate}
                tone={dueTone}
                onChange={(dueDate) => save({ dueDate }, { dueDate })}
              />
            </Prop>
            <Prop label="Labels">
              <LabelsPicker
                bare
                value={task.labels}
                labels={project?.labels ?? []}
                onChange={(labels) => save({ labels }, { labels })}
              />
            </Prop>
            <Prop label="Estimate">
              <EstimateInput
                value={task.estimate}
                onSave={(estimate) => save({ estimate }, { estimate })}
              />
            </Prop>
            <div className="space-y-2 border-t border-line pt-3 text-xs text-fg-muted">
              <p className="flex items-center gap-2">
                <span className="w-16 shrink-0">Reporter</span>
                <Avatar user={task.reporter} size="xs" />
                <span className="truncate text-fg">{task.reporter.name}</span>
              </p>
              <p className="flex gap-2">
                <span className="w-16 shrink-0">Created</span>
                <span className="text-fg" title={formatDateTime(task.createdAt)}>
                  {formatDate(task.createdAt)}
                </span>
              </p>
              <p className="flex gap-2">
                <span className="w-16 shrink-0">Updated</span>
                <span className="text-fg" title={formatDateTime(task.updatedAt)}>
                  {timeAgo(task.updatedAt)}
                </span>
              </p>
              {task.completedAt && (
                <p className="flex gap-2">
                  <span className="w-16 shrink-0">Completed</span>
                  <span className="text-fg">{formatDate(task.completedAt)}</span>
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Prop({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[80px_1fr] items-center gap-2 md:grid-cols-1 md:gap-0.5">
      <span className="text-xs font-medium text-fg-subtle md:px-2">{label}</span>
      <div className="min-w-0 [&>*]:w-full [&>*]:justify-start">{children}</div>
    </div>
  );
}

function EditableTitle({ title, onSave }: { title: string; onSave: (t: string) => void }) {
  const [value, setValue] = useState(title);
  const commit = () => {
    const next = value.trim();
    if (!next) return setValue(title);
    if (next !== title) onSave(next);
  };
  return (
    <textarea
      aria-label="Task title"
      value={value}
      rows={1}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === 'Escape') {
          setValue(title);
        }
      }}
      className="w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xl font-semibold leading-snug tracking-tight hover:border-line focus-visible:border-accent focus-visible:ring-0 [field-sizing:content]"
    />
  );
}

function Description({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  if (editing) {
    return (
      <div className="space-y-2">
        <Textarea
          autoFocus
          aria-label="Description (markdown)"
          rows={8}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setDraft(value);
              setEditing(false);
            }
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              onSave(draft);
              setEditing(false);
            }
          }}
          className="font-mono text-[13px]"
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              onSave(draft);
              setEditing(false);
            }}
          >
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDraft(value);
              setEditing(false);
            }}
          >
            Cancel
          </Button>
          <span className="ml-auto text-xs text-fg-subtle">Markdown · Ctrl+Enter to save</span>
        </div>
      </div>
    );
  }
  return (
    <div className="group relative">
      {value ? (
        <Markdown>{value}</Markdown>
      ) : (
        <p className="text-sm text-fg-subtle">No description yet.</p>
      )}
      <Button
        size="sm"
        variant="ghost"
        className="mt-2 text-fg-subtle"
        onClick={() => setEditing(true)}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit description
      </Button>
    </div>
  );
}

function Checklist({
  items,
  onChange,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}) {
  const [text, setText] = useState('');
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const add = () => {
    const t = text.trim();
    if (!t) return;
    onChange([...items, { id: `new-${Date.now()}`, text: t, done: false }]);
    setText('');
  };

  return (
    <section aria-labelledby="checklist-heading">
      <div className="mb-2 flex items-center gap-3">
        <h3 id="checklist-heading" className="text-sm font-semibold">
          Checklist
        </h3>
        {items.length > 0 && (
          <>
            <span className="text-xs tabular-nums text-fg-muted">
              {done}/{items.length}
            </span>
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Checklist progress"
            >
              <div
                className="h-full rounded-full bg-success transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </>
        )}
      </div>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="group flex items-center gap-2.5 rounded-md px-1 py-1 hover:bg-subtle"
          >
            <input
              type="checkbox"
              checked={item.done}
              onChange={() =>
                onChange(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))
              }
              className="h-4 w-4 cursor-pointer rounded border-line-strong accent-[rgb(var(--accent))]"
              aria-label={item.text}
            />
            <span className={cn('flex-1 text-sm', item.done && 'text-fg-subtle line-through')}>
              {item.text}
            </span>
            <button
              onClick={() => onChange(items.filter((i) => i.id !== item.id))}
              className="rounded p-1 text-fg-subtle opacity-0 hover:bg-muted hover:text-fg focus:opacity-100 group-hover:opacity-100"
              aria-label={`Remove "${item.text}"`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-1 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Plus className="ml-1 h-4 w-4 text-fg-subtle" aria-hidden />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add an item"
          aria-label="New checklist item"
          className="h-8 border-transparent bg-transparent px-1 hover:border-line"
          maxLength={200}
        />
      </form>
    </section>
  );
}

function EstimateInput({
  value,
  onSave,
}: {
  value: number | null;
  onSave: (v: number | null) => void;
}) {
  const [draft, setDraft] = useState(value?.toString() ?? '');
  useEffect(() => setDraft(value?.toString() ?? ''), [value]);
  const commit = () => {
    if (draft === (value?.toString() ?? '')) return;
    if (draft === '') return onSave(null);
    const n = Number(draft);
    if (Number.isInteger(n) && n >= 0 && n <= 100) onSave(n);
    else {
      toast.error('Estimate must be a whole number from 0 to 100');
      setDraft(value?.toString() ?? '');
    }
  };
  return (
    <div className="flex h-8 items-center rounded-md px-2 hover:bg-subtle focus-within:ring-2 focus-within:ring-accent/40">
      <input
        inputMode="numeric"
        aria-label="Estimate in points"
        value={draft}
        placeholder="None"
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-full bg-transparent text-sm placeholder:text-fg-muted focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
      />
      {draft && <span className="text-xs text-fg-subtle">pts</span>}
    </div>
  );
}

function Comments({ task, project }: { task: Task; project?: Project }) {
  const { user } = useAuth();
  const { data: comments, isPending, isError, refetch } = useComments(task.id);
  const add = useAddComment(task);
  const del = useDeleteComment(task);
  const [body, setBody] = useState('');

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    add.mutate(text, { onSuccess: () => setBody('') });
  };

  return (
    <div>
      {isPending ? (
        <div className="space-y-3 py-3">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : comments.length === 0 ? (
        <p className="py-4 text-sm text-fg-subtle">No comments yet. Start the conversation.</p>
      ) : (
        <ul className="divide-y divide-line">
          {comments.map((c) => (
            <li key={c.id} className="group flex gap-3 py-3">
              <Avatar user={c.author} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-medium">{c.author.name}</span>{' '}
                  <time
                    className="text-xs text-fg-subtle"
                    dateTime={c.createdAt}
                    title={formatDateTime(c.createdAt)}
                  >
                    {timeAgo(c.createdAt)}
                  </time>
                </p>
                <Markdown className="mt-1 break-words">{c.body}</Markdown>
              </div>
              {(c.author.id === user?.id || project?.myRole === 'owner') && (
                <button
                  onClick={() => del.mutate(c.id)}
                  className="self-start rounded p-1 text-fg-subtle opacity-0 hover:bg-subtle hover:text-danger focus:opacity-100 group-hover:opacity-100"
                  aria-label="Delete comment"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Avatar user={user} size="sm" className="mt-1.5 hidden sm:inline-flex" />
        <div className="flex-1 space-y-2">
          <Textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder="Leave a comment... (markdown supported)"
            aria-label="New comment"
            maxLength={5000}
            className="min-h-[64px]"
          />
          <div className="flex justify-end">
            <Button size="sm" type="submit" disabled={!body.trim()} loading={add.isPending}>
              Comment
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function TaskActivity({ taskId }: { taskId: string }) {
  const { data, isPending, isError, refetch } = useTaskActivity(taskId);
  if (isPending) return <Skeleton className="my-3 h-24" />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (!data.length) return <EmptyState icon={Pencil} title="No activity yet" />;
  return (
    <ul className="divide-y divide-line">
      {data.map((a) => (
        <ActivityItem key={a.id} activity={a} />
      ))}
    </ul>
  );
}
