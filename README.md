# Task Master

A team task and project management app in the spirit of a lightweight Linear or Jira: projects with roles, a drag-and-drop Kanban board, a sortable list view, filters and search, a personal "My tasks" inbox, task activity history and a project dashboard.

Built as a TypeScript MERN monorepo: **React 18 + Vite** on the front end, **Node.js + Express + MongoDB (Mongoose)** on the back end, with domain types, validation schemas and business rules shared between the two.

**Live demo:** https://harsh3851.github.io/Task-Master/ (click **Try the demo account**)

> The live demo is hosted on GitHub Pages, which only serves static files. It runs in **demo mode**: the same UI talks to an in-browser data source that stores data in `localStorage` and applies the same validation, permissions and ordering rules as the API. Run the project locally (or [deploy the API](#deployment)) for the full Node.js + MongoDB backend.

![Kanban board](docs/board-light.png)

| Dashboard                              | Task details                               |
| -------------------------------------- | ------------------------------------------ |
| ![Dashboard](docs/dashboard-light.png) | ![Task drawer](docs/task-drawer-light.png) |

| Dark theme                                 | Mobile                                                                                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Board in dark mode](docs/board-dark.png) | <img src="docs/mobile-board-light.png" alt="Board on a phone" width="260"> <img src="docs/mobile-dashboard-dark.png" alt="Dashboard on a phone, dark" width="260"> |

## Features

**Workspaces and access control**

- Register, sign in, sign out, plus a one-click demo account.
- Projects with members and two roles, `owner` and `member`, enforced on the server:
  - owners manage the project, members and labels, and can delete any task;
  - members create and edit tasks and comment; they can delete tasks they reported and their own comments;
  - non-members get `403` for everything in the project.
- A project always keeps at least one owner; removed members' tasks are unassigned.

**Tasks**

- Title, Markdown description (GitHub-flavoured, rendered safely), status (Backlog, To do, In progress, In review, Done), priority (Low, Medium, High, Urgent), assignee, labels, due date, estimate in points, checklist with progress, comments.
- Sequential, human-readable keys per project (`ATL-12`), allocated atomically.
- Activity log for every change: who changed which field, from what, to what, and when.

**Views**

- **Board**: drag and drop between columns and within a column (`@dnd-kit`), with mouse, touch and keyboard support (Space to pick up, arrow keys, Space to drop) and screen-reader announcements. Moves are optimistic and roll back with a toast if the server rejects them.
- **List**: sortable table (title, status, priority, due date, updated) with a compact mobile layout.
- **Filters** for status, priority, assignee (including "me" and "unassigned"), label and due date (overdue, today, next 7 days, none), plus full-text search over title, description and task key. Filters live in the URL, so every view is shareable.
- **My tasks**: everything assigned to you across projects, grouped into Overdue, Due this week, Later, No due date and Completed.
- **Dashboard**: open, overdue, due-this-week and completed-this-week counts; a 14-day created vs completed trend; status breakdown; workload by assignee (open tasks, in progress, points); recent activity.

**Experience**

- Keyboard shortcuts: `c` new task, `/` search, `b` / `l` / `d` board, list and dashboard, `m` my tasks, `?` cheat sheet, `Esc` to close.
- Light, dark and system themes; responsive down to 360px.
- Loading skeletons, empty states, error states with retry, and toasts.
- Accessible forms: labelled controls, inline errors wired with `aria-describedby`, visible focus states, focus-trapped dialogs.
- Dates are shown as `DD-MM-YYYY` everywhere.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React 18 UI<br/>(pages, board, dashboard)"]
    RQ["TanStack Query<br/>cache + optimistic updates"]
    DS{{"DataSource interface"}}
    API_SRC["apiSource<br/>fetch + token refresh"]
    DEMO_SRC["demoSource<br/>localStorage"]
    UI --> RQ --> DS
    DS -->|VITE_API_URL set| API_SRC
    DS -->|no VITE_API_URL| DEMO_SRC
  end

  subgraph Server["Node.js / Express API"]
    MW["helmet, cors, rate limit,<br/>pino logging, zod validation"]
    R["routes"] --> C["controllers"] --> S["services<br/>(RBAC, ordering, activity)"] --> M["Mongoose models"]
    MW --> R
  end

  SHARED[["@taskmaster/shared<br/>types · zod schemas · domain logic · demo seed"]]

  API_SRC -->|"HTTPS JSON<br/>Bearer access token<br/>httpOnly refresh cookie"| MW
  M --> DB[(MongoDB)]
  SHARED -.-> DS
  SHARED -.-> S
```

- **One contract, two implementations.** Every screen talks to a single `DataSource` interface (`client/src/data/source.ts`). `apiSource` calls the Express API; `demoSource` implements the same methods against `localStorage`. The mode is chosen at build time: `api` when `VITE_API_URL` is set, `demo` otherwise.
- **Shared package.** `shared/` holds the DTO types, the zod schemas (used for request validation on the server and for form and demo validation in the browser), the fractional-ordering helpers, the activity diff, the dashboard computation and the demo seed data. The API and the demo therefore agree on rules and numbers.
- **Server layering.** `routes → controllers → services → models`. Controllers only translate HTTP; services own business rules. `requireMembership()` in `access.service.ts` is the single RBAC choke point used by every project, task and comment operation.
- **Auth.** Short-lived JWT access token (15 minutes, kept in memory in the browser, never in storage) plus an opaque refresh token in an `httpOnly` cookie scoped to `/api/auth`. Refresh tokens are stored as HMAC hashes, rotated on every use, and reuse of an already-rotated token revokes the whole token family. Passwords are hashed with bcrypt. The client refreshes transparently on `401` with a single in-flight request.
- **Ordering.** Board order uses fractional ranking: a move only writes the moved task (its order is the midpoint of its new neighbours). When neighbours get too close the column is re-spaced in one bulk write.
- **Errors.** Every error leaves the API as `{ "error": { "code", "message", "details?" } }` via one central error handler (validation, cast errors, duplicates, malformed JSON, unknown routes and unexpected errors).

### Repository layout

```
.
├── client/            React 18 + Vite + TypeScript SPA
│   └── src/
│       ├── data/      DataSource interface, API client, localStorage demo source
│       ├── features/  auth, board, list, dashboard, tasks, projects, my tasks
│       ├── components/ layout shell and UI primitives
│       └── hooks/     TanStack Query hooks, filters in the URL, shortcuts, theme
├── server/            Express + Mongoose API
│   ├── src/           config, routes, controllers, services, models, middleware
│   └── test/          integration tests (supertest + mongodb-memory-server)
├── shared/            types, zod schemas, domain logic and demo seed used by both
├── scripts/           build-pages.mjs (GitHub Pages build)
├── docs/              screenshots
├── render.yaml        Render blueprint for the API
└── index.html, assets/   GitHub Pages build output (generated, committed)
```

## Data model

```mermaid
erDiagram
  USER ||--o{ PROJECT_MEMBER : "belongs to"
  PROJECT ||--|{ PROJECT_MEMBER : has
  PROJECT ||--o{ LABEL : defines
  PROJECT ||--o{ TASK : contains
  TASK }o--o| USER : "assignee"
  TASK }o--|| USER : "reporter"
  TASK ||--o{ CHECKLIST_ITEM : has
  TASK ||--o{ COMMENT : has
  TASK ||--o{ ACTIVITY : "history"
  USER ||--o{ REFRESH_TOKEN : owns

  USER {
    ObjectId _id
    string name
    string email "unique"
    string passwordHash "bcrypt, never selected"
    string avatarColor
  }
  PROJECT {
    ObjectId _id
    string name
    string key "e.g. ATL"
    string color
    ObjectId owner
    number taskSeq "atomic counter"
  }
  PROJECT_MEMBER {
    ObjectId user
    string role "owner | member"
    date joinedAt
  }
  LABEL {
    ObjectId _id
    string name
    string color
  }
  TASK {
    ObjectId _id
    ObjectId project
    number number
    string title
    string description "markdown"
    string status
    string priority
    date dueDate
    number estimate
    number order "fractional rank"
    date completedAt
    number commentCount
  }
  CHECKLIST_ITEM {
    ObjectId _id
    string text
    boolean done
  }
  COMMENT {
    ObjectId _id
    ObjectId task
    ObjectId author
    string body
  }
  ACTIVITY {
    ObjectId _id
    ObjectId project
    ObjectId task
    string taskKey
    string type
    array changes "field, from, to"
    date createdAt
  }
  REFRESH_TOKEN {
    string tokenHash "HMAC-SHA256"
    string family
    date expiresAt "TTL index"
    date revokedAt
  }
```

Members and labels are embedded in the project document (small, always read together); tasks, comments and activity are separate collections. Indexes: `tasks {project, number}` (unique), `{project, status, order}`, `{assignee, status}`; `projects {members.user}`; `activity {project, createdAt}` and `{task, createdAt}`; a TTL index removes expired refresh tokens.

## Tech stack

| Area      | Choices                                                                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Front end | React 18, TypeScript, Vite, React Router (HashRouter), TanStack Query, react-hook-form + zod, Tailwind CSS, Radix UI primitives, @dnd-kit, Recharts, react-markdown, sonner, lucide icons |
| Back end  | Node.js 20, Express 4, Mongoose 8, zod, jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit, cookie-parser, pino / pino-http                                                         |
| Testing   | Vitest, supertest, mongodb-memory-server, Testing Library, jsdom                                                                                                                          |
| Tooling   | npm workspaces, ESLint 9 (typescript-eslint, react-hooks), Prettier, tsup, tsx, concurrently                                                                                              |
| Hosting   | GitHub Pages (client), Render + MongoDB Atlas (API)                                                                                                                                       |

## Getting started

Requirements: **Node.js 20+** and npm 10+. MongoDB is optional for local development.

```bash
git clone https://github.com/Harsh3851/Task-Master.git
cd Task-Master
npm install
npm run dev
```

- API: http://localhost:4000 (health check at `/api/health`)
- Web app: http://localhost:5173, click **Try the demo account**

Without a `MONGODB_URI`, the API starts an **in-memory MongoDB** (mongodb-memory-server) and seeds the demo workspace, so nothing else needs to be installed. Data is lost when the API stops. To use a real database, copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, then run `npm run seed` to (re)load the demo data.

To run only the front end in demo mode (no API at all): `npm run dev:demo`.

Demo credentials: the demo button signs in as `demo@taskmaster.dev`. The other seeded users (`aisha@`, `rohan@`, `priya@`, `daniel@taskmaster.dev`) use the password `password123`.

### Scripts (repo root)

| Script                | What it does                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`         | API (tsx watch) and web app (Vite, pointed at the local API) together                                |
| `npm run dev:demo`    | Web app only, in demo mode                                                                           |
| `npm run build`       | Production builds of the API (`server/dist`) and the web app (`client/dist`)                         |
| `npm run build:pages` | GitHub Pages build written to the repository root (`index.html`, `assets/`, `404.html`, `.nojekyll`) |
| `npm test`            | Shared, API and client test suites                                                                   |
| `npm run lint`        | ESLint, TypeScript type checks for all packages, Prettier check                                      |
| `npm run format`      | Prettier write                                                                                       |
| `npm run seed`        | Reset and reload the demo workspace in `MONGODB_URI`                                                 |

### Environment variables

**API (`server/.env`)**, validated at start-up by `server/src/config/env.ts` (the process exits with a clear message if something is wrong):

| Variable                 | Default                 | Description                                                                                         |
| ------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV`               | `development`           | `development`, `test` or `production`                                                               |
| `PORT`                   | `4000`                  | HTTP port                                                                                           |
| `MONGODB_URI`            | empty                   | MongoDB connection string. Required in production; empty in development starts an in-memory MongoDB |
| `JWT_ACCESS_SECRET`      | dev-only value          | Secret for signing access tokens (32+ characters; required in production)                           |
| `REFRESH_TOKEN_SECRET`   | dev-only value          | HMAC key for hashing refresh tokens at rest (32+ characters; required in production)                |
| `ACCESS_TOKEN_TTL`       | `15m`                   | Access token lifetime                                                                               |
| `REFRESH_TOKEN_TTL_DAYS` | `7`                     | Refresh token lifetime in days                                                                      |
| `CORS_ORIGIN`            | `http://localhost:5173` | Comma-separated list of allowed browser origins                                                     |
| `COOKIE_SAMESITE`        | `lax`                   | `lax`, `strict` or `none` (use `none` when the client and API are on different sites)               |
| `COOKIE_SECURE`          | `false`                 | Must be `true` when `COOKIE_SAMESITE=none`                                                          |
| `SEED_DEMO_ON_START`     | `true`                  | Create the demo workspace on start if the demo user does not exist                                  |
| `LOG_LEVEL`              | `info`                  | pino log level                                                                                      |

**Web app (`client/.env`)**

| Variable       | Description                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL` | Base URL of the API, e.g. `https://task-master-api.onrender.com`. When empty the app runs in demo mode |

## API reference

All endpoints are under `/api`, accept and return JSON, and (except auth) require `Authorization: Bearer <accessToken>`. Errors use `{ "error": { "code", "message", "details?" } }` with codes such as `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`.

| Method | Path                                   | Access             | Description                                                                                                                                                                                                                                                           |
| ------ | -------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                              | public             | Liveness and database status                                                                                                                                                                                                                                          |
| POST   | `/auth/register`                       | public             | Create an account; returns `{ user, accessToken }` and sets the refresh cookie                                                                                                                                                                                        |
| POST   | `/auth/login`                          | public             | Sign in                                                                                                                                                                                                                                                               |
| POST   | `/auth/demo`                           | public             | Sign in as the demo user (seeds the demo workspace on first use)                                                                                                                                                                                                      |
| POST   | `/auth/refresh`                        | refresh cookie     | Rotate the refresh token and issue a new access token (`204` when no cookie)                                                                                                                                                                                          |
| POST   | `/auth/logout`                         | refresh cookie     | Revoke the refresh token family and clear the cookie                                                                                                                                                                                                                  |
| GET    | `/auth/me`                             | user               | Current user                                                                                                                                                                                                                                                          |
| GET    | `/projects`                            | user               | Projects the user belongs to, with role and open task count                                                                                                                                                                                                           |
| POST   | `/projects`                            | user               | Create a project (creator becomes owner)                                                                                                                                                                                                                              |
| GET    | `/projects/:projectId`                 | member             | Project with members and labels                                                                                                                                                                                                                                       |
| PATCH  | `/projects/:projectId`                 | owner              | Update name, description, colour                                                                                                                                                                                                                                      |
| DELETE | `/projects/:projectId`                 | owner              | Delete the project with its tasks, comments and activity                                                                                                                                                                                                              |
| POST   | `/projects/:projectId/members`         | owner              | Add a member by email `{ email, role }`                                                                                                                                                                                                                               |
| PATCH  | `/projects/:projectId/members/:userId` | owner              | Change a member's role                                                                                                                                                                                                                                                |
| DELETE | `/projects/:projectId/members/:userId` | owner, or self     | Remove a member or leave the project                                                                                                                                                                                                                                  |
| POST   | `/projects/:projectId/labels`          | owner              | Create a label                                                                                                                                                                                                                                                        |
| DELETE | `/projects/:projectId/labels/:labelId` | owner              | Delete a label (removed from tasks)                                                                                                                                                                                                                                   |
| GET    | `/projects/:projectId/tasks`           | member             | List tasks. Query: `status`, `priority`, `assignee` (`me`, `unassigned`, ids), `label`, `due` (`overdue`, `today`, `week`, `none`), `q`, `sort` (`order`, `priority`, `dueDate`, `createdAt`, `updatedAt`, `title`, `status`), `dir`. List values are comma-separated |
| POST   | `/projects/:projectId/tasks`           | member             | Create a task                                                                                                                                                                                                                                                         |
| GET    | `/projects/:projectId/activity`        | member             | Latest 50 project activity entries                                                                                                                                                                                                                                    |
| GET    | `/projects/:projectId/dashboard`       | member             | Dashboard statistics and recent activity                                                                                                                                                                                                                              |
| GET    | `/tasks/:taskId`                       | member             | Task details                                                                                                                                                                                                                                                          |
| PATCH  | `/tasks/:taskId`                       | member             | Update any task field; writes an activity entry with the field diff                                                                                                                                                                                                   |
| PATCH  | `/tasks/:taskId/move`                  | member             | Move on the board: `{ status, prevId?, nextId? }` (neighbours in the target column)                                                                                                                                                                                   |
| DELETE | `/tasks/:taskId`                       | owner, or reporter | Delete a task                                                                                                                                                                                                                                                         |
| GET    | `/tasks/:taskId/activity`              | member             | Task history                                                                                                                                                                                                                                                          |
| GET    | `/tasks/:taskId/comments`              | member             | Comments, oldest first                                                                                                                                                                                                                                                |
| POST   | `/tasks/:taskId/comments`              | member             | Add a comment `{ body }`                                                                                                                                                                                                                                              |
| DELETE | `/comments/:commentId`                 | owner, or author   | Delete a comment                                                                                                                                                                                                                                                      |
| GET    | `/me/tasks`                            | user               | Tasks assigned to the current user across projects (same filters)                                                                                                                                                                                                     |

Example:

```bash
TOKEN=$(curl -s -X POST localhost:4000/api/auth/demo | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')
curl -s localhost:4000/api/projects -H "Authorization: Bearer $TOKEN"
```

Auth endpoints are rate limited (50 requests per 15 minutes per IP).

## Testing

```bash
npm test
```

- **API integration tests** (`server/test`, Vitest + supertest) run against a real MongoDB started by **mongodb-memory-server**, with a fresh database per test file. They cover registration and validation, login, refresh-token rotation and reuse detection, logout, the demo login, project RBAC (non-members, members versus owners, last-owner protection), task CRUD, assignee and label validation, the activity diff, moves and column rebalancing, filters, search, sorting, comments permissions and dashboard numbers.
- **Shared tests** (`shared/test`) cover date formatting, fractional ordering, the activity diff, filters and the dashboard computation.
- **Client tests** (`client/src/__tests__`, Vitest + Testing Library) cover the login form (validation, server errors, demo sign-in), the task card and the demo data source (seed, validation, RBAC, moves and activity).

The first test run downloads a MongoDB binary for mongodb-memory-server (about 80 MB, cached afterwards).

## Deployment

The client is deployed to **GitHub Pages**; the API can be deployed to **Render** (free web service) with **MongoDB Atlas** (free M0 cluster).

### Client on GitHub Pages

GitHub Pages serves this repository's default branch from the root, so the production build is committed at the root while the source stays in `client/`.

```bash
npm run build:pages   # demo mode
git add index.html 404.html .nojekyll favicon.svg assets
git commit -m "build: update GitHub Pages build"
git push
```

In the repository settings, **Pages → Build and deployment → Deploy from a branch** should point at the default branch and `/ (root)`. The app uses a `HashRouter` (`/Task-Master/#/p/...`) so deep links work on static hosting, and Vite builds with `base: '/Task-Master/'`.

### API on Render + MongoDB Atlas

1. **Create the database.** In [MongoDB Atlas](https://www.mongodb.com/cloud/atlas), create a free **M0** cluster. Under _Database Access_ add a database user with a strong password. Under _Network Access_ allow `0.0.0.0/0` (Render's free tier has no fixed outbound IPs). Copy the connection string from _Connect → Drivers_ and add a database name, for example `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/taskmaster?retryWrites=true&w=majority`.
2. **Create the API service.** In [Render](https://render.com), choose **New → Blueprint** and select this repository; Render reads `render.yaml`. When prompted, set:
   - `MONGODB_URI` to the Atlas connection string;
   - `CORS_ORIGIN` to `https://harsh3851.github.io` (the origin only, no path).
     `JWT_ACCESS_SECRET` and `REFRESH_TOKEN_SECRET` are generated by Render; cookies are configured as `SameSite=None; Secure` because Pages and Render are different sites.
3. **Check it.** Once deployed, open `https://<your-service>.onrender.com/api/health`; it should return `{"status":"ok","db":"up"}`. The demo workspace is created automatically on first start.
4. **Point the client at the API** and republish Pages:
   ```bash
   VITE_API_URL=https://<your-service>.onrender.com npm run build:pages
   git add index.html 404.html .nojekyll favicon.svg assets
   git commit -m "build: point GitHub Pages build at the Render API"
   git push
   ```
   The demo banner disappears and the account menu shows "Connected to API".

Notes: Render's free instances sleep after inactivity, so the first request can take up to a minute. Some browsers block third-party cookies by default; if the session is not restored after a reload, put the API behind a custom subdomain of the same site as the client, or sign in again.

## License

MIT
