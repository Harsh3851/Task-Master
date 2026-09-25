import { zodResolver } from '@hookform/resolvers/zod';
import {
  addMemberSchema,
  formatDate,
  LABEL_COLORS,
  type Project,
  type ProjectRole,
} from '@taskmaster/shared';
import { Lock, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '@/auth/AuthContext';
import { LabelChip } from '@/components/TaskIcons';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Select, Textarea } from '@/components/ui/Input';
import {
  useAddMember,
  useCreateLabel,
  useDeleteLabel,
  useDeleteProject,
  useRemoveMember,
  useUpdateMember,
  useUpdateProject,
} from '@/hooks/queries';
import { cn } from '@/lib/cn';

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 border-b border-line py-6 first:pt-0 last:border-0 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function ProjectSettings({ project }: { project: Project }) {
  const isOwner = project.myRole === 'owner';
  return (
    <div className="mx-auto max-w-4xl px-4 pb-12 sm:px-6">
      {!isOwner && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-line bg-subtle px-3 py-2 text-sm text-fg-muted">
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          You are a member of this project. Only owners can change settings, members and labels.
        </div>
      )}
      <General project={project} disabled={!isOwner} />
      <Members project={project} isOwner={isOwner} />
      <Labels project={project} isOwner={isOwner} />
      {isOwner && <DangerZone project={project} />}
    </div>
  );
}

const generalSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  description: z.string().max(500),
});

function General({ project, disabled }: { project: Project; disabled: boolean }) {
  const update = useUpdateProject(project.id);
  const [color, setColor] = useState(project.color);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof generalSchema>>({
    resolver: zodResolver(generalSchema),
    values: { name: project.name, description: project.description },
  });
  return (
    <Section title="General" description="Name, description and colour of the project.">
      <form
        onSubmit={handleSubmit((v) => update.mutate({ ...v, color }))}
        className="space-y-4"
        noValidate
      >
        <Field label="Name" error={formState.errors.name?.message}>
          <Input disabled={disabled} {...register('name')} />
        </Field>
        <Field label="Description" error={formState.errors.description?.message}>
          <Textarea disabled={disabled} rows={3} {...register('description')} />
        </Field>
        <fieldset disabled={disabled}>
          <legend className="mb-1.5 text-[13px] font-medium">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                className={cn(
                  'h-7 w-7 rounded-md ring-offset-2 ring-offset-canvas disabled:opacity-60',
                  color === c && 'ring-2 ring-fg',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </fieldset>
        {!disabled && (
          <Button type="submit" size="sm" loading={update.isPending}>
            Save changes
          </Button>
        )}
      </form>
    </Section>
  );
}

function Members({ project, isOwner }: { project: Project; isOwner: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const add = useAddMember(project.id);
  const updateRole = useUpdateMember(project.id);
  const remove = useRemoveMember(project.id);
  const { register, handleSubmit, reset, formState } = useForm<{
    email: string;
    role: ProjectRole;
  }>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { email: '', role: 'member' },
  });

  return (
    <Section
      title="Members"
      description="Owners manage settings and members. Members can create, edit and comment on tasks."
    >
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {project.members.map((m) => {
          const self = m.user.id === user?.id;
          return (
            <li key={m.user.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <Avatar user={m.user} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.user.name} {self && <span className="text-fg-subtle">(you)</span>}
                </p>
                <p className="truncate text-xs text-fg-muted">
                  {m.user.email} · joined {formatDate(m.joinedAt)}
                </p>
              </div>
              {isOwner ? (
                <Select
                  aria-label={`Role for ${m.user.name}`}
                  value={m.role}
                  onChange={(e) =>
                    updateRole.mutate({ userId: m.user.id, role: e.target.value as ProjectRole })
                  }
                  className="h-8 w-28 text-[13px]"
                >
                  <option value="owner">Owner</option>
                  <option value="member">Member</option>
                </Select>
              ) : (
                <span className="rounded-full bg-subtle px-2 py-0.5 text-xs capitalize text-fg-muted">
                  {m.role}
                </span>
              )}
              {(isOwner || self) && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={self ? 'Leave project' : `Remove ${m.user.name}`}
                  title={self ? 'Leave project' : 'Remove member'}
                  onClick={() => {
                    if (
                      !window.confirm(
                        self
                          ? `Leave ${project.name}?`
                          : `Remove ${m.user.name} from ${project.name}?`,
                      )
                    )
                      return;
                    remove.mutate(m.user.id, { onSuccess: () => self && navigate('/') });
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {isOwner && (
        <form
          onSubmit={handleSubmit((v) => add.mutate(v, { onSuccess: () => reset() }))}
          className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start"
          noValidate
        >
          <Field
            label="Invite by email"
            srOnlyLabel
            error={formState.errors.email?.message}
            className="flex-1"
          >
            <Input
              type="email"
              placeholder="teammate@company.com (must have an account)"
              {...register('email')}
            />
          </Field>
          <Select aria-label="Role" className="sm:w-32" {...register('role')}>
            <option value="member">Member</option>
            <option value="owner">Owner</option>
          </Select>
          <Button type="submit" loading={add.isPending}>
            Add member
          </Button>
        </form>
      )}
    </Section>
  );
}

function Labels({ project, isOwner }: { project: Project; isOwner: boolean }) {
  const create = useCreateLabel(project.id);
  const del = useDeleteLabel(project.id);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(LABEL_COLORS[1]);
  return (
    <Section title="Labels" description="Use labels to group tasks across statuses.">
      <ul className="flex flex-wrap gap-2">
        {project.labels.map((l) => (
          <li key={l.id} className="inline-flex items-center gap-1">
            <LabelChip label={l} className="text-xs" />
            {isOwner && (
              <button
                onClick={() => window.confirm(`Delete the label "${l.name}"?`) && del.mutate(l.id)}
                className="rounded p-0.5 text-fg-subtle hover:bg-subtle hover:text-danger"
                aria-label={`Delete label ${l.name}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form
          className="mt-4 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            create.mutate({ name: name.trim(), color }, { onSuccess: () => setName('') });
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New label"
            aria-label="New label name"
            maxLength={30}
            className="w-48"
          />
          <div className="flex gap-1" role="radiogroup" aria-label="Label colour">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn(
                  'h-6 w-6 rounded-full ring-offset-2 ring-offset-canvas',
                  color === c && 'ring-2 ring-fg',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <Button type="submit" size="sm" variant="outline" loading={create.isPending}>
            Add label
          </Button>
        </form>
      )}
    </Section>
  );
}

function DangerZone({ project }: { project: Project }) {
  const del = useDeleteProject();
  const navigate = useNavigate();
  return (
    <Section
      title="Danger zone"
      description="Deleting a project removes all of its tasks, comments and history."
    >
      <Button
        variant="danger"
        onClick={() => {
          if (window.prompt(`Type ${project.key} to delete "${project.name}"`) === project.key) {
            del.mutate(project.id, { onSuccess: () => navigate('/') });
          }
        }}
      >
        <Trash2 className="h-4 w-4" aria-hidden /> Delete project
      </Button>
    </Section>
  );
}
