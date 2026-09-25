import type { DueFilter, ProjectRole, TaskPriority, TaskSortField, TaskStatus } from './constants';

/** Public projection of a user, safe to embed in any response. */
export interface UserSummary {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
}

export interface AuthUser extends UserSummary {
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface ProjectMember {
  user: UserSummary;
  role: ProjectRole;
  joinedAt: string;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  color: string;
  members: ProjectMember[];
  labels: Label[];
  /** Role of the requesting user in this project. */
  myRole: ProjectRole;
  openTaskCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  projectId: string;
  /** Sequential number inside the project, e.g. 12 for ATL-12. */
  number: number;
  /** Human readable key, e.g. ATL-12. */
  key: string;
  title: string;
  /** Markdown. */
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: UserSummary | null;
  reporter: UserSummary;
  /** Label ids (resolved against the project's labels). */
  labels: string[];
  /** Calendar date, YYYY-MM-DD, or null. */
  dueDate: string | null;
  /** Estimate in story points. */
  estimate: number | null;
  checklist: ChecklistItem[];
  /** Fractional rank inside the status column. */
  order: number;
  completedAt: string | null;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

/** A task returned from cross-project views ("My tasks"). */
export interface TaskWithProject extends Task {
  project: { id: string; name: string; key: string; color: string };
}

export interface Comment {
  id: string;
  taskId: string;
  author: UserSummary;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityType =
  | 'task.created'
  | 'task.updated'
  | 'task.moved'
  | 'task.deleted'
  | 'comment.added'
  | 'project.created'
  | 'member.added'
  | 'member.removed';

export interface ActivityChange {
  field: string;
  from: string | null;
  to: string | null;
}

export interface Activity {
  id: string;
  projectId: string;
  taskId: string | null;
  taskKey: string | null;
  taskTitle: string | null;
  actor: UserSummary;
  type: ActivityType;
  changes: ActivityChange[];
  createdAt: string;
}

export interface TrendPoint {
  /** YYYY-MM-DD */
  date: string;
  created: number;
  completed: number;
}

export interface WorkloadEntry {
  user: UserSummary | null;
  open: number;
  inProgress: number;
  done: number;
  points: number;
}

export interface DashboardStats {
  total: number;
  open: number;
  byStatus: Record<TaskStatus, number>;
  byPriority: Record<TaskPriority, number>;
  overdue: number;
  dueThisWeek: number;
  completedThisWeek: number;
  trend: TrendPoint[];
  workload: WorkloadEntry[];
}

export interface TaskFilters {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  /** User ids, or the special values `me` and `unassigned`. */
  assignee?: string[];
  label?: string[];
  due?: DueFilter;
  q?: string;
  sort?: TaskSortField;
  dir?: 'asc' | 'desc';
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** Dashboard payload: computed stats plus the latest project activity. */
export interface Dashboard extends DashboardStats {
  recentActivity: Activity[];
}
