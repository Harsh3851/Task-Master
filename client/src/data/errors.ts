/** Error thrown by both data sources, mirroring the API's `{ error: { code, message } }` shape. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return 'Network error - check your connection and try again';
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
