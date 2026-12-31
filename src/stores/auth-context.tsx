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
  loggedOutExplicitly: boolean;
  clearLogoutFlag: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: Exclude<UserRole, 'ADMIN'>;
    specialtyDimension?: Dimension;
    areaCode?: string;
    district?: string;
    province?: string;
    organization?: string;
    pdpaAccepted?: boolean;
  }) => Promise<RegisterResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loggedOutExplicitly, setLoggedOutExplicitly] = useState<boolean>(false);

  const clearLogoutFlag = useCallback(() => {
    setLoggedOutExplicitly(false);
  }, []);

  // POT-V2-001: Always register auth-expired & cross-tab storage listeners unconditionally
  useEffect(() => {
    const handleAuthExpired = () => {
      setLoggedOutExplicitly(false);
      setStoredToken(null);
      setUser(null);
      queryClient.clear();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'termtem_access_token' && !e.newValue) {
        setUser(null);
        queryClient.clear();
      }
    };
    window.addEventListener('termtem-auth-expired', handleAuthExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('termtem-auth-expired', handleAuthExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [queryClient]);

  // Initial session hydration (supports both stored access token and HttpOnly refresh cookie)
  useEffect(() => {
    let active = true;
    const token = getStoredToken();

    const hydrate = async () => {
      try {
        if (token) {
          const profile = await authApi.me();
          if (active) setUser(profile);
        } else {
          // Attempt silent refresh from HttpOnly cookie if access token was cleared
          const refreshed = await authApi.refresh();
          if (active && refreshed.accessToken) {
            setStoredToken(refreshed.accessToken);
            setUser(refreshed.user);
          }
        }
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login({ email, password });
      queryClient.clear();
      setLoggedOutExplicitly(false);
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
      province?: string;
      organization?: string;
      pdpaAccepted?: boolean;
    }): Promise<RegisterResult> => {
      const res = await authApi.register(payload);
      if (!res.pendingApproval && res.accessToken) {
        queryClient.clear();
        setLoggedOutExplicitly(false);
        setStoredToken(res.accessToken);
        setUser(res.user);
      }
      return { pendingApproval: res.pendingApproval, user: res.user };
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    void authApi.logout().catch(() => undefined);
    setLoggedOutExplicitly(true);
    setStoredToken(null);
    setUser(null);
    queryClient.clear();
    window.dispatchEvent(new Event('termtem-offline-queue-updated'));
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      loading,
      loggedOutExplicitly,
      clearLogoutFlag,
      login,
      register,
      logout,
    }),
    [
      user,
      loading,
      loggedOutExplicitly,
      clearLogoutFlag,
      login,
      register,
      logout,
    ],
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
