import { FolderPlus } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useShell } from '@/components/layout/AppShell';
import { FullPageSpinner } from '@/components/FullPageSpinner';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/Feedback';
import { useProjects } from '@/hooks/queries';
import { LAST_PROJECT_KEY } from './ProjectLayout';

/** `/` opens the last visited project, the first project, or an empty workspace. */
export function HomeRedirect() {
  const { data: projects, isPending, isError, refetch } = useProjects();
  const { openNewProject } = useShell();
  if (isPending) return <FullPageSpinner />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderPlus}
        title="Create your first project"
        description="Projects hold your team's tasks, board and dashboard."
        action={<Button onClick={openNewProject}>New project</Button>}
        className="py-24"
      />
    );
  }
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_PROJECT_KEY);
  } catch {
    /* ignore */
  }
  const target = projects.find((p) => p.id === last) ?? projects[0];
  return <Navigate to={`/p/${target.id}/board`} replace />;
}
