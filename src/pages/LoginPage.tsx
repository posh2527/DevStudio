import { Loader2, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DevStudioLogo } from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(name.trim(), email.trim(), password);
      } else {
        await email;
        await login(email.trim(), password);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] p-4 text-[#F1F3F9]">
      <div className="w-full max-w-md rounded-2xl border border-[#242836] bg-[#11131A] p-6 shadow-2xl shadow-black/60">
        <div className="flex items-center gap-3">
          <DevStudioLogo className="h-9 w-9" />
          <div>
            <h1 className="text-base font-semibold tracking-tight">DevStudio</h1>
            <p className="text-xs text-[#8A91A6]">
              {mode === 'login'
                ? 'Sign in to your engineering workspace'
                : 'Create a new profile stored in SQLite'}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-lg border border-[#232735] bg-[#0D0F15] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'bg-[#1D2130] text-white'
                : 'text-[#8A91A6] hover:text-[#D5DAE6]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'register'
                ? 'bg-[#1D2130] text-white'
                : 'text-[#8A91A6] hover:text-[#D5DAE6]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#CBD2E1]">
                Full Name
              </label>
              <div className="relative mt-1">
                <UserIcon className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#6B7285]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="h-9 w-full rounded-lg border border-[#272B39] bg-[#0B0C10] pr-3 pl-9 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#CBD2E1]">
              Email
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#6B7285]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@team.dev"
                className="h-9 w-full rounded-lg border border-[#272B39] bg-[#0B0C10] pr-3 pl-9 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD2E1]">
              Password
            </label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#6B7285]" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-9 w-full rounded-lg border border-[#272B39] bg-[#0B0C10] pr-3 pl-9 text-xs text-[#F1F3F9] placeholder-[#656C80] focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 text-xs font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{mode === 'login' ? 'Sign In' : 'Create Profile'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
