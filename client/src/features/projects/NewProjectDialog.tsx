import { zodResolver } from '@hookform/resolvers/zod';
import { LABEL_COLORS } from '@taskmaster/shared';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { useCreateProject } from '@/hooks/queries';
import { cn } from '@/lib/cn';

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9]{1,5}$/, '2-6 letters or digits, starting with a letter'),
  description: z.string().max(500),
  color: z.string(),
});
type Values = z.infer<typeof schema>;

const suggestKey = (name: string) =>
  name
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(2, 'X');

export function NewProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const navigate = useNavigate();
  const create = useCreateProject();
  const { register, handleSubmit, watch, setValue, reset, getFieldState, formState } =
    useForm<Values>({
      resolver: zodResolver(schema),
      defaultValues: { name: '', key: '', description: '', color: LABEL_COLORS[0] },
    });

  useEffect(() => {
    if (open) reset({ name: '', key: '', description: '', color: LABEL_COLORS[0] });
  }, [open, reset]);

  const name = watch('name');
  const color = watch('color');
  useEffect(() => {
    if (!getFieldState('key').isDirty && name) setValue('key', suggestKey(name));
  }, [name, getFieldState, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    const project = await create.mutateAsync(values);
    onOpenChange(false);
    navigate(`/p/${project.id}/board`);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="New project"
        description="Projects group tasks and the people working on them."
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Field label="Name" error={formState.errors.name?.message}>
            <Input autoFocus placeholder="e.g. Mobile App" {...register('name')} />
          </Field>
          <Field
            label="Key"
            error={formState.errors.key?.message}
            hint="Used as the prefix for task IDs, e.g. MOB-12."
          >
            <Input className="uppercase" maxLength={6} {...register('key')} />
          </Field>
          <Field label="Description" error={formState.errors.description?.message}>
            <Textarea
              rows={3}
              placeholder="What is this project about?"
              {...register('description')}
            />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {LABEL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setValue('color', c)}
                  aria-label={`Colour ${c}`}
                  aria-pressed={color === c}
                  className={cn(
                    'h-7 w-7 rounded-md ring-offset-2 ring-offset-surface transition',
                    color === c && 'ring-2 ring-fg',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={formState.isSubmitting}>
              Create project
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
