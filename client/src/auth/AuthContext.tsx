import type { AuthUser, LoginInput, RegisterInput } from '@taskmaster/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { data } from '@/data';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: AuthUser | null;
  status: Status;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  loginAsDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  const signIn = useCallback(
    (u: AuthUser) => {
      qc.clear();
      setUser(u);
      setStatus('authenticated');
    },
    [qc],
  );

  useEffect(() => {
    let active = true;
    data.auth
      .restore()
      .then((u) => {
        if (!active) return;
        setUser(u);
        setStatus(u ? 'authenticated' : 'anonymous');
      })
      .catch(() => active && setStatus('anonymous'));
    const off = data.auth.onExpired(() => {
      setUser(null);
      setStatus('anonymous');
      toast.info('Your session has ended. Please sign in again.');
    });
    return () => {
      active = false;
      off();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login: async (input) => signIn(await data.auth.login(input)),
      register: async (input) => signIn(await data.auth.register(input)),
      loginAsDemo: async () => signIn(await data.auth.demo()),
      logout: async () => {
        await data.auth.logout();
        qc.clear();
        setUser(null);
        setStatus('anonymous');
      },
    }),
    [user, status, signIn, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
