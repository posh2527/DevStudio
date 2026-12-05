import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ENV_CONFIG } from '../config/env';
import type { User } from '../types';

interface BackendAuthUser {
  id: string;
  fullName?: string;
  name?: string;
  email: string;
  title?: string;
  avatarColor?: string;
}

function mapBackendUser(raw: BackendAuthUser): User {
  const fullName = raw.fullName || raw.name || raw.email.split('@')[0];
  const parts = fullName.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase();

  return {
    id: raw.id,
    name: fullName,
    email: raw.email,
    title: raw.title || 'Software Engineer',
    initials,
    avatarColor: raw.avatarColor || '#6366F1',
  };
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const apiBase = ENV_CONFIG.API_BASE_URL.replace(/\/+$/, '');

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/auth/me`, {
        credentials: 'include',
      });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = (await res.json()) as {
        success?: boolean;
        data?: BackendAuthUser | { user?: BackendAuthUser };
        user?: BackendAuthUser;
      };
      const rawUser =
        (data.data && 'user' in data.data ? data.data.user : data.data) ??
        data.user;
      if (data.success && rawUser) {
        setUser(mapBackendUser(rawUser as BackendAuthUser));
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const parseJsonResponse = useCallback(
    async (res: Response, endpoint: string) => {
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          `Expected JSON from ${apiBase}${endpoint} (HTTP ${res.status}), got "${contentType || 'HTML'}". Check VITE_API_BASE_URL.`,
        );
      }
      return res.json();
    },
    [apiBase],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await parseJsonResponse(res, '/auth/login')) as {
        success?: boolean;
        message?: string;
        data?: { user?: BackendAuthUser };
        user?: BackendAuthUser;
      };
      const rawUser = data.data?.user ?? data.user;
      if (!res.ok || !rawUser) {
        throw new Error(data.message || 'Invalid email or password.');
      }
      setUser(mapBackendUser(rawUser));
    },
    [apiBase, parseJsonResponse],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await fetch(`${apiBase}/auth/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await parseJsonResponse(res, '/auth/register')) as {
        success?: boolean;
        message?: string;
        data?: { user?: BackendAuthUser };
        user?: BackendAuthUser;
      };
      const rawUser = data.data?.user ?? data.user;
      if (!res.ok || !rawUser) {
        throw new Error(data.message || 'Registration failed.');
      }
      setUser(mapBackendUser(rawUser));
    },
    [apiBase, parseJsonResponse],
  );

  const logout = useCallback(async () => {
    try {
      await fetch(`${apiBase}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setUser(null);
    }
  }, [apiBase]);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
