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

interface StoredLocalAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  title: string;
  initials: string;
  avatarColor: string;
}

const LOCAL_ACCOUNTS_KEY = 'devstudio_local_accounts_v1';
const ACTIVE_USER_KEY = 'devstudio_active_user_v1';
const AUTH_MODE_KEY = 'devstudio_auth_mode_v1';

const AVATAR_COLORS = [
  '#6366F1',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
];

function pickColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : fullName.slice(0, 2).toUpperCase();
}

function mapBackendUser(raw: BackendAuthUser): User {
  const fullName = raw.fullName || raw.name || raw.email.split('@')[0];
  return {
    id: raw.id,
    name: fullName,
    email: raw.email,
    title: raw.title || 'Software Engineer',
    initials: makeInitials(fullName),
    avatarColor: raw.avatarColor || pickColor(raw.email),
  };
}

function loadLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

function saveActiveLocalUser(user: User | null, mode: 'backend' | 'local'): void {
  try {
    if (user) {
      window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
      window.localStorage.setItem(AUTH_MODE_KEY, mode);
    } else {
      window.localStorage.removeItem(ACTIVE_USER_KEY);
      window.localStorage.removeItem(AUTH_MODE_KEY);
    }
  } catch {
    // ignore
  }
}

function loadActiveLocalUser(): User | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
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
  const [user, setUser] = useState<User | null>(() => loadActiveLocalUser());
  const [isLoading, setIsLoading] = useState(true);

  const apiBase = ENV_CONFIG.API_BASE_URL.replace(/\/+$/, '');

  const refreshUser = useCallback(async () => {
    const cached = loadActiveLocalUser();
    const authMode = window.localStorage.getItem(AUTH_MODE_KEY);

    if (authMode === 'local' && cached) {
      setUser(cached);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(`${apiBase}/auth/me`, {
        credentials: 'include',
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setUser(cached);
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
        const mapped = mapBackendUser(rawUser as BackendAuthUser);
        saveActiveLocalUser(mapped, 'backend');
        setUser(mapped);
      } else {
        setUser(cached);
      }
    } catch {
      setUser(cached);
    } finally {
      setIsLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        throw new Error('Email and password are required.');
      }

      // Try backend auth first if available
      try {
        const res = await fetch(`${apiBase}/auth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as {
            success?: boolean;
            message?: string;
            data?: { user?: BackendAuthUser };
            user?: BackendAuthUser;
          };
          if (res.status === 401) {
            throw new Error(data.message || 'Invalid email or password.');
          }
          const rawUser = data.data?.user ?? data.user;
          if (res.ok && rawUser) {
            const mapped = mapBackendUser(rawUser);
            saveActiveLocalUser(mapped, 'backend');
            setUser(mapped);
            return;
          }
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.message === 'Invalid email or password.'
        ) {
          throw err;
        }
        // Network/CORS/HTML error: fall through to local profile auth
      }

      // Local profile auth fallback (works offline & without backend)
      const accounts = loadLocalAccounts();
      const existing = accounts.find((a) => a.email === normalizedEmail);
      if (existing) {
        if (existing.password !== password) {
          throw new Error('Invalid email or password.');
        }
        const localUser: User = {
          id: existing.id,
          name: existing.name,
          email: existing.email,
          title: existing.title,
          initials: existing.initials,
          avatarColor: existing.avatarColor,
        };
        saveActiveLocalUser(localUser, 'local');
        setUser(localUser);
        return;
      }

      // Auto-provision local profile on first sign-in in demo/mock mode
      const derivedName = normalizedEmail.split('@')[0] || 'Developer';
      const created: StoredLocalAccount = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name: derivedName,
        email: normalizedEmail,
        password,
        title: 'Software Engineer',
        initials: makeInitials(derivedName),
        avatarColor: pickColor(normalizedEmail),
      };
      saveLocalAccounts([...accounts, created]);
      const localUser: User = {
        id: created.id,
        name: created.name,
        email: created.email,
        title: created.title,
        initials: created.initials,
        avatarColor: created.avatarColor,
      };
      saveActiveLocalUser(localUser, 'local');
      setUser(localUser);
    },
    [apiBase],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const trimmedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();
      if (trimmedName.length < 2) {
        throw new Error('Full name must be at least 2 characters.');
      }
      if (!normalizedEmail) {
        throw new Error('Email is required.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      // Try backend registration first if available
      try {
        const res = await fetch(`${apiBase}/auth/register`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: trimmedName,
            email: normalizedEmail,
            password,
          }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as {
            success?: boolean;
            message?: string;
            data?: { user?: BackendAuthUser };
            user?: BackendAuthUser;
          };
          if (res.status === 409) {
            throw new Error(
              data.message || 'An account with this email already exists.',
            );
          }
          const rawUser = data.data?.user ?? data.user;
          if (res.ok && rawUser) {
            const mapped = mapBackendUser(rawUser);
            saveActiveLocalUser(mapped, 'backend');
            setUser(mapped);
            return;
          }
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.message.includes('already exists')
        ) {
          throw err;
        }
        // Network/CORS/HTML error: fall through to local profile registration
      }

      const accounts = loadLocalAccounts();
      if (accounts.some((a) => a.email === normalizedEmail)) {
        throw new Error('An account with this email already exists.');
      }

      const created: StoredLocalAccount = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name: trimmedName,
        email: normalizedEmail,
        password,
        title: 'Software Engineer',
        initials: makeInitials(trimmedName),
        avatarColor: pickColor(normalizedEmail),
      };
      saveLocalAccounts([...accounts, created]);
      const localUser: User = {
        id: created.id,
        name: created.name,
        email: created.email,
        title: created.title,
        initials: created.initials,
        avatarColor: created.avatarColor,
      };
      saveActiveLocalUser(localUser, 'local');
      setUser(localUser);
    },
    [apiBase],
  );

  const logout = useCallback(async () => {
    try {
      await fetch(`${apiBase}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // ignore network errors during logout
    } finally {
      saveActiveLocalUser(null, 'local');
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
