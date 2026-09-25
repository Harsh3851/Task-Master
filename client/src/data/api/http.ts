import type { ApiErrorBody, AuthResponse } from '@taskmaster/shared';
import { ApiError } from '../errors';

type Query = Record<string, string | number | string[] | undefined | null>;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Attach the access token and transparently refresh it on 401. */
  auth?: boolean;
}

/**
 * Minimal fetch client for the Task Master API.
 *  - keeps the short-lived access token in memory only (never in storage)
 *  - the refresh token lives in an httpOnly cookie the browser sends itself
 *  - on 401, performs a single-flight refresh and retries the request once
 */
export function createHttpClient(baseUrl: string) {
  let accessToken: string | null = null;
  let refreshing: Promise<AuthResponse | null> | null = null;
  const expiredListeners = new Set<() => void>();

  const buildUrl = (path: string, query?: Query) => {
    const url = new URL(`${baseUrl}/api${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (value.length) url.searchParams.set(key, value.join(','));
      } else url.searchParams.set(key, String(value));
    }
    return url.toString();
  };

  async function raw<T>(path: string, opts: RequestOptions): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      credentials: 'include',
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    if (res.status === 204) return undefined as T;
    const data = (await res.json().catch(() => null)) as unknown;
    if (!res.ok) {
      const body = data as ApiErrorBody | null;
      throw new ApiError(
        res.status,
        body?.error?.code ?? 'HTTP_ERROR',
        body?.error?.message ?? `Request failed (${res.status})`,
        body?.error?.details,
      );
    }
    return data as T;
  }

  /** Exchanges the refresh cookie for a new access token (deduplicated). */
  function refresh(): Promise<AuthResponse | null> {
    // 204 = no session cookie; 401 = cookie invalid, expired or revoked.
    refreshing ??= raw<AuthResponse | undefined>('/auth/refresh', { method: 'POST', auth: false })
      .then((session) => {
        accessToken = session?.accessToken ?? null;
        return session ?? null;
      })
      .catch(() => {
        accessToken = null;
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    try {
      return await raw<T>(path, opts);
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401 || opts.auth === false) throw err;
      const session = await refresh();
      if (!session) {
        expiredListeners.forEach((l) => l());
        throw err;
      }
      return raw<T>(path, opts);
    }
  }

  return {
    request,
    refresh,
    setAccessToken(token: string | null) {
      accessToken = token;
    },
    onExpired(listener: () => void) {
      expiredListeners.add(listener);
      return () => expiredListeners.delete(listener);
    },
  };
}

export type HttpClient = ReturnType<typeof createHttpClient>;
