import { Navigate, Route, Routes } from 'react-router-dom';
import { RedirectIfAuthenticated, RequireAuth } from '@/auth/guards';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState } from '@/components/ui/Feedback';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { MyTasksPage } from '@/features/mytasks/MyTasksPage';
import { HomeRedirect } from '@/features/projects/HomeRedirect';
import { ProjectLayout } from '@/features/projects/ProjectLayout';
import { Compass } from 'lucide-react';

export function App() {
  return (
    <Routes>
      <Route element={<RedirectIfAuthenticated />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<HomeRedirect />} />
          <Route path="my-tasks" element={<MyTasksPage />} />
          <Route path="p/:projectId/*" element={<ProjectLayout />} />
          <Route
            path="*"
            element={
              <EmptyState
                icon={Compass}
                title="Page not found"
                description="The page you are looking for does not exist."
                className="py-24"
              />
            }
          />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
