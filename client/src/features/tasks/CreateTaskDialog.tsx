import { zodResolver } from '@hookform/resolvers/zod';
import type { TaskPriority, TaskStatus } from '@taskmaster/shared';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useCreateTask, useProject, useProjects } from '@/hooks/queries';
import { useTaskDrawer } from '@/hooks/useTaskDrawer';
import { DateField } from './DateField';
import { AssigneePicker, LabelsPicker, PriorityPicker, StatusPicker } from './TaskPickers';

const formSchema = z.object({
  projectId: z.string().min(1, 'Choose a project'),
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
  description: z.string().max(20_000),
  status: z.custom<TaskStatus>(),
  priority: z.custom<TaskPriority>(),
  assigneeId: z.string().nullable(),
  labels: z.array(z.string()),
  dueDate: z.string().nullable(),
  estimate: z
    .string()
    .refine(
      (v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 100),
      'Use a whole number from 0 to 100',
    ),
});
type FormValues = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaults: { projectId?: string; status?: TaskStatus };
}

export function CreateTaskDialog({ open, onOpenChange, defaults }: Props) {
  const { data: projects } = useProjects();
  const drawer = useTaskDrawer();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: blank(defaults),
  });
  const { register, handleSubmit, control, watch, reset, formState } = form;

  useEffect(() => {
    if (open) reset(blank(defaults));
  }, [open, defaults.projectId, defaults.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const projectId = watch('projectId');
  const { data: project } = useProject(projectId || undefined);
  const create = useCreateTask(projectId);

  const onSubmit = handleSubmit(async (values) => {
    const task = await create.mutateAsync({
      title: values.title,
      description: values.description,
      status: values.status,
      priority: values.priority,
      assigneeId: values.assigneeId,
      labels: values.labels,
      dueDate: values.dueDate,
      estimate: values.estimate === '' ? null : Number(values.estimate),
    });
    onOpenChange(false);
    toast.success(`${task.key} created`, {
      description: task.title,
      action: { label: 'Open', onClick: () => drawer.open(task.id) },
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="New task" className="max-w-xl">
        {projects && projects.length === 0 ? (
          <p className="text-sm text-fg-muted">Create a project first, then add tasks to it.</p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Create task">
            {(projects?.length ?? 0) > 1 && (
              <Field label="Project" error={formState.errors.projectId?.message}>
                <Select
                  {...register('projectId')}
                  onChange={(e) => {
                    form.setValue('projectId', e.target.value);
                    form.setValue('assigneeId', null);
                    form.setValue('labels', []);
                  }}
                >
                  {projects?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Title" error={formState.errors.title?.message}>
              <Input autoFocus placeholder="What needs to be done?" {...register('title')} />
            </Field>
            <Field
              label="Description"
              hint="Markdown supported."
              error={formState.errors.description?.message}
            >
              <Textarea
                rows={4}
                placeholder="Add context, acceptance criteria or links..."
                {...register('description')}
              />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldLabel label="Status">
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <StatusPicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </FieldLabel>
              <FieldLabel label="Priority">
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <PriorityPicker value={field.value} onChange={field.onChange} />
                  )}
                />
              </FieldLabel>
              <FieldLabel label="Assignee">
                <Controller
                  control={control}
                  name="assigneeId"
                  render={({ field }) => (
                    <AssigneePicker
                      value={field.value}
                      members={project?.members ?? []}
                      onChange={field.onChange}
                    />
                  )}
                />
              </FieldLabel>
              <FieldLabel label="Due date">
                <Controller
                  control={control}
                  name="dueDate"
                  render={({ field }) => (
                    <DateField value={field.value} onChange={field.onChange} />
                  )}
                />
              </FieldLabel>
              <FieldLabel label="Labels">
                <Controller
                  control={control}
                  name="labels"
                  render={({ field }) => (
                    <LabelsPicker
                      value={field.value}
                      labels={project?.labels ?? []}
                      onChange={field.onChange}
                    />
                  )}
                />
              </FieldLabel>
              <Field label="Estimate (points)" error={formState.errors.estimate?.message}>
                <Input
                  inputMode="numeric"
                  placeholder="e.g. 3"
                  className="h-8"
                  {...register('estimate')}
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={formState.isSubmitting}>
                Create task
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FieldLabel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 [&>*]:w-full">
      <span className="text-[13px] font-medium">{label}</span>
      {children}
    </div>
  );
}

const blank = (d: Props['defaults']): FormValues => ({
  projectId: d.projectId ?? '',
  title: '',
  description: '',
  status: d.status ?? 'todo',
  priority: 'medium',
  assigneeId: null,
  labels: [],
  dueDate: null,
  estimate: '',
});
