import type {
  Activity,
  AddMemberInput,
  AuthUser,
  Comment,
  CreateProjectInput,
  CreateTaskInput,
  Dashboard,
  LabelInput,
  LoginInput,
  MoveTaskInput,
  Project,
  ProjectRole,
  RegisterInput,
  Task,
  TaskFilters,
  TaskWithProject,
  UpdateProjectInput,
  UpdateTaskInput,
} from '@taskmaster/shared';

/**
 * The single data-access contract used by the UI. It is implemented twice:
 * `apiSource` (Express + MongoDB over HTTP) and `demoSource` (localStorage).
 */
export interface DataSource {
  readonly mode: 'api' | 'demo';
  /** Demo mode only: restore the original seed data (keeps the demo session). */
  resetDemo?: () => Promise<void>;

  auth: {
    /** Restores the session on page load (refresh cookie or stored demo session). */
    restore(): Promise<AuthUser | null>;
    login(input: LoginInput): Promise<AuthUser>;
    register(input: RegisterInput): Promise<AuthUser>;
    demo(): Promise<AuthUser>;
    logout(): Promise<void>;
    /** Called when the session can no longer be refreshed. */
    onExpired(listener: () => void): () => void;
  };

  projects: {
    list(): Promise<Project[]>;
    get(id: string): Promise<Project>;
    create(input: CreateProjectInput): Promise<Project>;
    update(id: string, input: UpdateProjectInput): Promise<Project>;
    remove(id: string): Promise<void>;
    addMember(id: string, input: AddMemberInput): Promise<Project>;
    updateMember(id: string, userId: string, role: ProjectRole): Promise<Project>;
    removeMember(id: string, userId: string): Promise<void>;
    createLabel(id: string, input: LabelInput): Promise<Project>;
    deleteLabel(id: string, labelId: string): Promise<Project>;
    activity(id: string): Promise<Activity[]>;
    dashboard(id: string): Promise<Dashboard>;
  };

  tasks: {
    list(projectId: string, filters?: TaskFilters): Promise<Task[]>;
    mine(filters?: TaskFilters): Promise<TaskWithProject[]>;
    get(id: string): Promise<Task>;
    create(projectId: string, input: CreateTaskInput): Promise<Task>;
    update(id: string, input: UpdateTaskInput): Promise<Task>;
    move(id: string, input: MoveTaskInput): Promise<Task>;
    remove(id: string): Promise<void>;
    activity(id: string): Promise<Activity[]>;
    comments(id: string): Promise<Comment[]>;
    addComment(id: string, body: string): Promise<Comment>;
    deleteComment(commentId: string): Promise<void>;
  };
}
