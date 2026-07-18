import { createContext, useContext, type ReactNode } from 'react';
import type { AuthUserDTO } from '@finance/shared';
import { useLogout, useMe } from '../api/auth';

interface AuthContextValue {
  user: AuthUserDTO | null | undefined;
  isLoading: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  const logoutMutation = useLogout();

  const value: AuthContextValue = {
    user,
    isLoading,
    logout: () => logoutMutation.mutate(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
