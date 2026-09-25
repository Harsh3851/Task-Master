const apiUrl = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '');

export const config = {
  /** `api` talks to the Express backend; `demo` keeps everything in localStorage. */
  mode: apiUrl ? ('api' as const) : ('demo' as const),
  apiUrl,
  repoUrl: 'https://github.com/Harsh3851/Task-Master',
  readmeUrl: 'https://github.com/Harsh3851/Task-Master#readme',
};
