import {
  DUE_FILTERS,
  TASK_PRIORITIES,
  TASK_SORT_FIELDS,
  TASK_STATUSES,
  type TaskFilters,
} from '@taskmaster/shared';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const list = <T extends string>(raw: string | null, allowed?: readonly T[]) => {
  const values = (raw ?? '').split(',').filter(Boolean) as T[];
  const valid = allowed ? values.filter((v) => allowed.includes(v)) : values;
  return valid.length ? valid : undefined;
};

/** Task filters stored in the URL so views are shareable and survive reloads. */
export function useTaskFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<TaskFilters>(() => {
    const due = params.get('due');
    const sort = params.get('sort');
    const dir = params.get('dir');
    return {
      status: list(params.get('status'), TASK_STATUSES),
      priority: list(params.get('priority'), TASK_PRIORITIES),
      assignee: list(params.get('assignee')),
      label: list(params.get('label')),
      due: DUE_FILTERS.includes(due as never) ? (due as TaskFilters['due']) : undefined,
      q: params.get('q') || undefined,
      sort: TASK_SORT_FIELDS.includes(sort as never) ? (sort as TaskFilters['sort']) : undefined,
      dir: dir === 'asc' || dir === 'desc' ? dir : undefined,
    };
  }, [params]);

  const setFilters = useCallback(
    (patch: Partial<TaskFilters>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            const str = Array.isArray(value) ? value.join(',') : (value ?? '');
            if (str) next.set(key, String(str));
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const clear = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams();
        const task = prev.get('task');
        if (task) next.set('task', task);
        return next;
      },
      { replace: true },
    );
  }, [setParams]);

  const activeCount = [
    filters.status,
    filters.priority,
    filters.assignee,
    filters.label,
    filters.due,
    filters.q,
  ].filter((v) => (Array.isArray(v) ? v.length : Boolean(v))).length;

  return { filters, setFilters, clear, activeCount };
}
