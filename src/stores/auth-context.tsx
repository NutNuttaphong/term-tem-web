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
const SESSION_HINT_KEY = 'termtem_has_session';

function getHasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setHasSessionHint(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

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
      setHasSessionHint(false);
      setStoredToken(null);
      setUser(null);
      queryClient.clear();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'termtem_access_token' && !e.newValue) {
        setHasSessionHint(false);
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
          if (active) {
            setHasSessionHint(true);
            setUser(profile);
          }
        } else if (getHasSessionHint()) {
          // Only attempt silent refresh when a prior active session exists (avoids 401 noise for guests)
          const refreshed = await authApi.refresh();
          if (active && refreshed.accessToken) {
            setStoredToken(refreshed.accessToken);
            setHasSessionHint(true);
            setUser(refreshed.user);
          }
        }
      } catch {
        setHasSessionHint(false);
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
      setHasSessionHint(true);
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
        setHasSessionHint(true);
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
    setHasSessionHint(false);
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
