import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** The open task lives in `?task=<id>` so it can be linked to and survives reloads. */
export function useTaskDrawer() {
  const [params, setParams] = useSearchParams();
  const taskId = params.get('task');
  const open = useCallback(
    (id: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('task', id);
        return next;
      }),
    [setParams],
  );
  const close = useCallback(
    () =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('task');
        return next;
      }),
    [setParams],
  );
  return { taskId, open, close };
}
