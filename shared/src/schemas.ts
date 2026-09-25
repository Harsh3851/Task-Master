import { z } from 'zod';
import {
  DUE_FILTERS,
  PROJECT_ROLES,
  TASK_PRIORITIES,
  TASK_SORT_FIELDS,
  TASK_STATUSES,
} from './constants';

const objectId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/, 'Invalid id');
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Use a valid date');
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #6366f1');

/* ------------------------------------------------------------------ auth */

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

/* -------------------------------------------------------------- projects */

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9]{1,5}$/, 'Key must be 2-6 letters or digits, starting with a letter'),
  description: z.string().trim().max(500).optional().default(''),
  color: hexColor.optional(),
});
export type CreateProjectInput = z.input<typeof createProjectSchema>;

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(500),
    color: hexColor,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const addMemberSchema = z.object({
  email: emailSchema,
  role: z.enum(PROJECT_ROLES).default('member'),
});
export type AddMemberInput = z.input<typeof addMemberSchema>;

export const updateMemberSchema = z.object({ role: z.enum(PROJECT_ROLES) });

export const labelSchema = z.object({
  name: z.string().trim().min(1, 'Label name is required').max(30),
  color: hexColor,
});
export type LabelInput = z.infer<typeof labelSchema>;

/* ----------------------------------------------------------------- tasks */

const checklistItemSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  text: z.string().trim().min(1).max(200),
  done: z.boolean().default(false),
});

const taskFields = {
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
  description: z.string().max(20_000),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: objectId.nullable(),
  labels: z.array(objectId).max(10),
  dueDate: isoDate.nullable(),
  estimate: z.number().int().min(0).max(100).nullable(),
  checklist: z.array(checklistItemSchema).max(50),
};

export const createTaskSchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional().default(''),
  status: taskFields.status.optional().default('todo'),
  priority: taskFields.priority.optional().default('medium'),
  assigneeId: taskFields.assigneeId.optional().default(null),
  labels: taskFields.labels.optional().default([]),
  dueDate: taskFields.dueDate.optional().default(null),
  estimate: taskFields.estimate.optional().default(null),
  checklist: taskFields.checklist.optional().default([]),
});
export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type CreateTaskData = z.output<typeof createTaskSchema>;

export const updateTaskSchema = z
  .object(taskFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
export type UpdateTaskData = z.output<typeof updateTaskSchema>;

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES),
  /** Id of the task that will sit directly above the moved task (null/omitted = top). */
  prevId: objectId.nullable().optional(),
  /** Id of the task that will sit directly below the moved task (null/omitted = bottom). */
  nextId: objectId.nullable().optional(),
});
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .transform((v) => (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(item));

export const taskQuerySchema = z.object({
  status: csv(z.enum(TASK_STATUSES)).optional(),
  priority: csv(z.enum(TASK_PRIORITIES)).optional(),
  assignee: csv(z.union([z.literal('me'), z.literal('unassigned'), objectId])).optional(),
  label: csv(objectId).optional(),
  due: z.enum(DUE_FILTERS).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(TASK_SORT_FIELDS).optional(),
  dir: z.enum(['asc', 'desc']).optional(),
});
export type TaskQuery = z.infer<typeof taskQuerySchema>;

/* -------------------------------------------------------------- comments */

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000),
});
export type CommentInput = z.infer<typeof commentSchema>;
