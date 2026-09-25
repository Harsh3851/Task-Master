import {
  DEMO_USER_EMAIL,
  DEMO_USER_PASSWORD,
  type ProjectRole,
  type TaskPriority,
  type TaskStatus,
} from './constants';

/**
 * Realistic demo workspace used by both the API seed script and the
 * in-browser demo data source. Dates are expressed relative to "now" so the
 * dashboard always looks alive.
 */

export interface SeedUser {
  ref: string;
  name: string;
  email: string;
  password: string;
  avatarColor: string;
}

export interface SeedComment {
  author: string;
  body: string;
  daysAgo: number;
}

export interface SeedTask {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  reporter: string;
  labels: string[];
  /** Due date relative to today (negative = overdue), or null. */
  dueInDays: number | null;
  estimate: number | null;
  checklist?: { text: string; done: boolean }[];
  createdDaysAgo: number;
  /** For done tasks: when it was completed. */
  completedDaysAgo?: number;
  /** For tasks that moved: status history used to generate activity. */
  history?: { from: TaskStatus; to: TaskStatus; daysAgo: number; by: string }[];
  comments?: SeedComment[];
}

export interface SeedProject {
  name: string;
  key: string;
  description: string;
  color: string;
  owner: string;
  createdDaysAgo: number;
  members: { user: string; role: ProjectRole }[];
  labels: { ref: string; name: string; color: string }[];
  tasks: SeedTask[];
}

export interface DemoSeed {
  users: SeedUser[];
  projects: SeedProject[];
}

const PASSWORD = 'password123';

export const demoSeed: DemoSeed = {
  users: [
    {
      ref: 'harsh',
      name: 'Harsh Shukla',
      email: DEMO_USER_EMAIL,
      password: DEMO_USER_PASSWORD,
      avatarColor: '#6366f1',
    },
    {
      ref: 'aisha',
      name: 'Aisha Khan',
      email: 'aisha@taskmaster.dev',
      password: PASSWORD,
      avatarColor: '#db2777',
    },
    {
      ref: 'rohan',
      name: 'Rohan Mehta',
      email: 'rohan@taskmaster.dev',
      password: PASSWORD,
      avatarColor: '#059669',
    },
    {
      ref: 'priya',
      name: 'Priya Nair',
      email: 'priya@taskmaster.dev',
      password: PASSWORD,
      avatarColor: '#d97706',
    },
    {
      ref: 'daniel',
      name: 'Daniel Brooks',
      email: 'daniel@taskmaster.dev',
      password: PASSWORD,
      avatarColor: '#0891b2',
    },
  ],
  projects: [
    {
      name: 'Atlas Web App',
      key: 'ATL',
      description: 'Customer-facing web app: onboarding, billing and the new analytics workspace.',
      color: '#6366f1',
      owner: 'harsh',
      createdDaysAgo: 30,
      members: [
        { user: 'harsh', role: 'owner' },
        { user: 'aisha', role: 'owner' },
        { user: 'rohan', role: 'member' },
        { user: 'priya', role: 'member' },
        { user: 'daniel', role: 'member' },
      ],
      labels: [
        { ref: 'frontend', name: 'Frontend', color: '#0ea5e9' },
        { ref: 'backend', name: 'Backend', color: '#8b5cf6' },
        { ref: 'bug', name: 'Bug', color: '#ef4444' },
        { ref: 'design', name: 'Design', color: '#ec4899' },
        { ref: 'infra', name: 'Infra', color: '#64748b' },
        { ref: 'perf', name: 'Performance', color: '#f59e0b' },
      ],
      tasks: [
        {
          title: 'Set up CI pipeline with lint, test and build stages',
          description:
            'Run on every pull request.\n\n- Cache `node_modules` between runs\n- Fail the build on lint warnings\n- Upload coverage as an artifact',
          status: 'done',
          priority: 'high',
          assignee: 'rohan',
          reporter: 'harsh',
          labels: ['infra'],
          dueInDays: -18,
          estimate: 3,
          createdDaysAgo: 29,
          completedDaysAgo: 20,
          checklist: [
            { text: 'Lint + typecheck job', done: true },
            { text: 'Unit and integration tests', done: true },
            { text: 'Production build', done: true },
          ],
          history: [
            { from: 'todo', to: 'in_progress', daysAgo: 24, by: 'rohan' },
            { from: 'in_progress', to: 'done', daysAgo: 20, by: 'rohan' },
          ],
        },
        {
          title: 'Design system: buttons, inputs and form fields',
          description:
            'Build accessible primitives with visible focus states and a dark theme variant.',
          status: 'done',
          priority: 'medium',
          assignee: 'priya',
          reporter: 'aisha',
          labels: ['design', 'frontend'],
          dueInDays: -12,
          estimate: 5,
          createdDaysAgo: 27,
          completedDaysAgo: 13,
          comments: [
            {
              author: 'aisha',
              body: 'Please make sure the focus ring meets WCAG AA contrast in dark mode.',
              daysAgo: 18,
            },
            {
              author: 'priya',
              body: 'Done - used a 2px ring with a 2px offset, contrast is 4.8:1 on both themes.',
              daysAgo: 14,
            },
          ],
        },
        {
          title: 'Email verification on sign-up',
          description: 'Send a signed, single-use link that expires after 24 hours.',
          status: 'done',
          priority: 'high',
          assignee: 'daniel',
          reporter: 'harsh',
          labels: ['backend'],
          dueInDays: -9,
          estimate: 3,
          createdDaysAgo: 25,
          completedDaysAgo: 10,
        },
        {
          title: 'Migrate session storage to Redis',
          description:
            'Sessions are currently in memory which breaks when we scale to two instances.',
          status: 'done',
          priority: 'medium',
          assignee: 'rohan',
          reporter: 'rohan',
          labels: ['backend', 'infra'],
          dueInDays: -6,
          estimate: 5,
          createdDaysAgo: 22,
          completedDaysAgo: 7,
        },
        {
          title: 'Fix date picker closing on first click in Safari',
          description:
            'Repro: open the task form in Safari 17, click the due date field - the popover closes immediately.',
          status: 'done',
          priority: 'urgent',
          assignee: 'priya',
          reporter: 'daniel',
          labels: ['bug', 'frontend'],
          dueInDays: -5,
          estimate: 2,
          createdDaysAgo: 8,
          completedDaysAgo: 5,
          comments: [
            {
              author: 'priya',
              body: 'Root cause: `blur` fires before `click` in Safari. Switched to `pointerdown` outside detection.',
              daysAgo: 5,
            },
          ],
        },
        {
          title: 'Add rate limiting to the public API',
          description: '100 requests per minute per API key, with `Retry-After` on 429 responses.',
          status: 'done',
          priority: 'high',
          assignee: 'daniel',
          reporter: 'aisha',
          labels: ['backend'],
          dueInDays: -3,
          estimate: 3,
          createdDaysAgo: 12,
          completedDaysAgo: 3,
        },
        {
          title: 'Onboarding checklist for new workspaces',
          description:
            'Guide new admins through inviting teammates, creating a first project and connecting billing.',
          status: 'done',
          priority: 'medium',
          assignee: 'harsh',
          reporter: 'aisha',
          labels: ['frontend', 'design'],
          dueInDays: -2,
          estimate: 5,
          createdDaysAgo: 14,
          completedDaysAgo: 2,
        },
        {
          title: 'Lazy-load the charts bundle',
          description:
            'The analytics route pulls 180 KB of charting code into the main bundle. Split it out.',
          status: 'done',
          priority: 'low',
          assignee: 'harsh',
          reporter: 'harsh',
          labels: ['perf', 'frontend'],
          dueInDays: null,
          estimate: 2,
          createdDaysAgo: 9,
          completedDaysAgo: 1,
        },
        {
          title: 'Billing: proration when switching plans mid-cycle',
          description:
            'Charge or credit the difference for the remaining days.\n\n**Edge cases**\n\n1. Downgrade with unpaid invoice\n2. Switching twice in one day',
          status: 'in_review',
          priority: 'urgent',
          assignee: 'daniel',
          reporter: 'aisha',
          labels: ['backend'],
          dueInDays: 1,
          estimate: 8,
          createdDaysAgo: 11,
          checklist: [
            { text: 'Upgrade path', done: true },
            { text: 'Downgrade path', done: true },
            { text: 'Invoice preview endpoint', done: true },
            { text: 'Webhook reconciliation', done: false },
          ],
          history: [
            { from: 'todo', to: 'in_progress', daysAgo: 8, by: 'daniel' },
            { from: 'in_progress', to: 'in_review', daysAgo: 1, by: 'daniel' },
          ],
          comments: [
            {
              author: 'aisha',
              body: 'Can we show a preview of the prorated amount before the user confirms?',
              daysAgo: 6,
            },
            {
              author: 'daniel',
              body: 'Yes - added `GET /billing/preview`. PR is up for review.',
              daysAgo: 1,
            },
          ],
        },
        {
          title: 'Keyboard shortcuts for the board',
          description: '`c` to create, `/` to search, `?` for the cheat sheet.',
          status: 'in_review',
          priority: 'medium',
          assignee: 'harsh',
          reporter: 'priya',
          labels: ['frontend'],
          dueInDays: 2,
          estimate: 3,
          createdDaysAgo: 7,
          comments: [
            {
              author: 'priya',
              body: 'Looks great. Can `Esc` also close the task drawer?',
              daysAgo: 1,
            },
          ],
        },
        {
          title: 'Audit log export as CSV',
          description:
            'Admins need to export 90 days of workspace activity for compliance reviews.',
          status: 'in_review',
          priority: 'medium',
          assignee: 'rohan',
          reporter: 'aisha',
          labels: ['backend'],
          dueInDays: 4,
          estimate: 3,
          createdDaysAgo: 10,
        },
        {
          title: 'Analytics workspace: saved views',
          description:
            'Let users save a combination of filters, grouping and date range as a named view.',
          status: 'in_progress',
          priority: 'high',
          assignee: 'harsh',
          reporter: 'aisha',
          labels: ['frontend', 'backend'],
          dueInDays: 3,
          estimate: 8,
          createdDaysAgo: 9,
          checklist: [
            { text: 'Data model and API', done: true },
            { text: 'Save view dialog', done: true },
            { text: 'Views sidebar', done: false },
            { text: 'Share view with teammates', done: false },
          ],
          history: [{ from: 'todo', to: 'in_progress', daysAgo: 5, by: 'harsh' }],
          comments: [
            {
              author: 'rohan',
              body: 'API is merged - `POST /views` and `GET /views?scope=team`.',
              daysAgo: 3,
            },
          ],
        },
        {
          title: 'Search results page returns duplicates',
          description: 'Tasks matching both title and description appear twice when paginating.',
          status: 'in_progress',
          priority: 'urgent',
          assignee: 'rohan',
          reporter: 'daniel',
          labels: ['bug', 'backend'],
          dueInDays: -1,
          estimate: 2,
          createdDaysAgo: 4,
          comments: [
            {
              author: 'daniel',
              body: 'Customer reported this twice today, bumping to urgent.',
              daysAgo: 2,
            },
            {
              author: 'rohan',
              body: 'Found it - the cursor uses `updatedAt` which is not unique. Switching to `(updatedAt, _id)`.',
              daysAgo: 1,
            },
          ],
        },
        {
          title: 'Dark theme for the settings pages',
          description: 'Settings still use hard-coded light colours.',
          status: 'in_progress',
          priority: 'low',
          assignee: 'priya',
          reporter: 'priya',
          labels: ['design', 'frontend'],
          dueInDays: 6,
          estimate: 2,
          createdDaysAgo: 6,
        },
        {
          title: 'Invite teammates by email',
          description:
            'Owners can invite by email; invites expire after 7 days and can be revoked.',
          status: 'in_progress',
          priority: 'high',
          assignee: 'daniel',
          reporter: 'harsh',
          labels: ['backend', 'frontend'],
          dueInDays: 5,
          estimate: 5,
          createdDaysAgo: 8,
          checklist: [
            { text: 'Invite model and token', done: true },
            { text: 'Invite email template', done: false },
            { text: 'Accept invite flow', done: false },
          ],
        },
        {
          title: 'Reduce API p95 latency on the dashboard endpoint',
          description:
            'Currently ~850 ms. Target is under 300 ms. Add compound indexes and cache the counts.',
          status: 'in_progress',
          priority: 'medium',
          assignee: 'rohan',
          reporter: 'aisha',
          labels: ['perf', 'backend'],
          dueInDays: 8,
          estimate: 5,
          createdDaysAgo: 5,
        },
        {
          title: 'Mobile layout for the task drawer',
          description:
            'On screens under 640px the drawer should take the full width with a sticky header.',
          status: 'todo',
          priority: 'medium',
          assignee: 'priya',
          reporter: 'harsh',
          labels: ['frontend', 'design'],
          dueInDays: 7,
          estimate: 3,
          createdDaysAgo: 4,
        },
        {
          title: 'Two-factor authentication (TOTP)',
          description: 'Support authenticator apps with recovery codes.',
          status: 'todo',
          priority: 'high',
          assignee: 'daniel',
          reporter: 'aisha',
          labels: ['backend'],
          dueInDays: 12,
          estimate: 8,
          createdDaysAgo: 6,
        },
        {
          title: 'Webhook retries with exponential backoff',
          description:
            'Retry failed deliveries up to 8 times over 24 hours and surface failures in the UI.',
          status: 'todo',
          priority: 'medium',
          assignee: 'rohan',
          reporter: 'rohan',
          labels: ['backend', 'infra'],
          dueInDays: 10,
          estimate: 5,
          createdDaysAgo: 3,
        },
        {
          title: 'Empty states for projects without tasks',
          description: 'Friendly illustration and a clear call to action.',
          status: 'todo',
          priority: 'low',
          assignee: 'priya',
          reporter: 'priya',
          labels: ['design'],
          dueInDays: 4,
          estimate: 1,
          createdDaysAgo: 2,
        },
        {
          title: 'Invoice PDF shows wrong tax label for EU customers',
          description: 'Should display "VAT" with the customer VAT id when reverse charge applies.',
          status: 'todo',
          priority: 'urgent',
          assignee: 'daniel',
          reporter: 'aisha',
          labels: ['bug', 'backend'],
          dueInDays: -2,
          estimate: 2,
          createdDaysAgo: 3,
        },
        {
          title: 'Write runbook for database failover',
          description: 'Document the steps, owners and expected recovery time.',
          status: 'todo',
          priority: 'medium',
          assignee: 'harsh',
          reporter: 'rohan',
          labels: ['infra'],
          dueInDays: 9,
          estimate: 2,
          createdDaysAgo: 2,
        },
        {
          title: 'Bulk edit tasks from the list view',
          description: 'Select multiple rows and change status, assignee or labels in one go.',
          status: 'todo',
          priority: 'medium',
          assignee: null,
          reporter: 'aisha',
          labels: ['frontend'],
          dueInDays: 14,
          estimate: 5,
          createdDaysAgo: 1,
        },
        {
          title: 'Upgrade to Node.js 22 LTS',
          description: 'Check native dependencies and update the Docker base image.',
          status: 'backlog',
          priority: 'low',
          assignee: 'rohan',
          reporter: 'rohan',
          labels: ['infra'],
          dueInDays: null,
          estimate: 2,
          createdDaysAgo: 13,
        },
        {
          title: 'Slack integration for task notifications',
          description: 'Post assignment and status changes to a chosen channel.',
          status: 'backlog',
          priority: 'medium',
          assignee: null,
          reporter: 'aisha',
          labels: ['backend'],
          dueInDays: null,
          estimate: 8,
          createdDaysAgo: 15,
        },
        {
          title: 'Custom fields per project',
          description:
            'Text, number, date and single-select fields configurable by project owners.',
          status: 'backlog',
          priority: 'low',
          assignee: null,
          reporter: 'harsh',
          labels: ['backend', 'frontend'],
          dueInDays: null,
          estimate: 13,
          createdDaysAgo: 20,
        },
        {
          title: 'Accessibility audit of the board view',
          description:
            'Screen reader announcements for drag and drop, keyboard reordering, colour contrast.',
          status: 'backlog',
          priority: 'high',
          assignee: 'priya',
          reporter: 'harsh',
          labels: ['frontend', 'design'],
          dueInDays: 20,
          estimate: 3,
          createdDaysAgo: 5,
        },
        {
          title: 'Recurring tasks',
          description: 'Daily, weekly and monthly recurrence with a configurable end date.',
          status: 'backlog',
          priority: 'low',
          assignee: null,
          reporter: 'daniel',
          labels: ['backend'],
          dueInDays: null,
          estimate: 8,
          createdDaysAgo: 11,
        },
        {
          title: 'Image uploads in task descriptions',
          description: 'Paste or drop images; store in object storage with signed URLs.',
          status: 'backlog',
          priority: 'medium',
          assignee: 'daniel',
          reporter: 'priya',
          labels: ['backend', 'frontend'],
          dueInDays: null,
          estimate: 5,
          createdDaysAgo: 7,
        },
        {
          title: 'Evaluate moving charts to server-side rendering',
          description:
            'Spike: measure first contentful paint with SSR charts versus lazy-loaded client charts.',
          status: 'backlog',
          priority: 'low',
          assignee: 'harsh',
          reporter: 'harsh',
          labels: ['perf'],
          dueInDays: null,
          estimate: 2,
          createdDaysAgo: 1,
        },
      ],
    },
    {
      name: 'Marketing Site',
      key: 'MKT',
      description: 'Public website, blog and launch campaign pages.',
      color: '#10b981',
      owner: 'aisha',
      createdDaysAgo: 18,
      members: [
        { user: 'aisha', role: 'owner' },
        { user: 'harsh', role: 'member' },
        { user: 'priya', role: 'member' },
      ],
      labels: [
        { ref: 'content', name: 'Content', color: '#10b981' },
        { ref: 'seo', name: 'SEO', color: '#f59e0b' },
        { ref: 'design', name: 'Design', color: '#ec4899' },
      ],
      tasks: [
        {
          title: 'Launch announcement blog post',
          description: 'Draft, review with product, schedule for launch day.',
          status: 'in_progress',
          priority: 'high',
          assignee: 'aisha',
          reporter: 'aisha',
          labels: ['content'],
          dueInDays: 3,
          estimate: 3,
          createdDaysAgo: 6,
        },
        {
          title: 'Pricing page redesign',
          description: 'Clearer plan comparison table and FAQ.',
          status: 'todo',
          priority: 'medium',
          assignee: 'priya',
          reporter: 'aisha',
          labels: ['design'],
          dueInDays: 9,
          estimate: 5,
          createdDaysAgo: 4,
        },
        {
          title: 'Fix Open Graph images for blog posts',
          description: 'Social previews show the default image instead of the post cover.',
          status: 'todo',
          priority: 'medium',
          assignee: 'harsh',
          reporter: 'priya',
          labels: ['seo'],
          dueInDays: 2,
          estimate: 1,
          createdDaysAgo: 2,
        },
        {
          title: 'Customer case study: Northwind',
          description: 'Interview notes are in the shared drive.',
          status: 'backlog',
          priority: 'low',
          assignee: null,
          reporter: 'aisha',
          labels: ['content'],
          dueInDays: null,
          estimate: 3,
          createdDaysAgo: 10,
        },
        {
          title: 'Sitemap and robots.txt',
          description: 'Generate the sitemap at build time.',
          status: 'done',
          priority: 'medium',
          assignee: 'harsh',
          reporter: 'aisha',
          labels: ['seo'],
          dueInDays: -4,
          estimate: 1,
          createdDaysAgo: 12,
          completedDaysAgo: 4,
        },
      ],
    },
  ],
};
