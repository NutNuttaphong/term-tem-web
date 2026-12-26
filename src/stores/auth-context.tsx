import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, getStoredToken, setStoredToken } from '../api/client';
import type { Dimension, User, UserRole } from '../types/domain';

interface RegisterResult {
  pendingApproval: boolean;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: Exclude<UserRole, 'ADMIN'>;
    specialtyDimension?: Dimension;
    areaCode?: string;
    district?: string;
    organization?: string;
  }) => Promise<RegisterResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    authApi
      .me()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        setStoredToken(null);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleAuthExpired = () => {
      setStoredToken(null);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener('termtem-auth-expired', handleAuthExpired);

    return () => {
      active = false;
      window.removeEventListener('termtem-auth-expired', handleAuthExpired);
    };
  }, [queryClient]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      queryClient.clear();
      setStoredToken(res.accessToken);
      setUser(res.user);
      return res.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      fullName: string;
      role: Exclude<UserRole, 'ADMIN'>;
      specialtyDimension?: Dimension;
      areaCode?: string;
      district?: string;
      organization?: string;
    }): Promise<RegisterResult> => {
      const res = await authApi.register(payload);
      if (!res.pendingApproval && res.accessToken) {
        queryClient.clear();
        setStoredToken(res.accessToken);
        setUser(res.user);
      }
      return { pendingApproval: res.pendingApproval, user: res.user };
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
    window.dispatchEvent(new Event('termtem-offline-queue-updated'));
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
