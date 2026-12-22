import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { aetherApi, ApiClientError } from '../services/api';
import type { AuthSessionResponse } from '../types/tmdb';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMessage(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }
    if (mode === 'register' && !trimmedName) {
      setErrorMessage('Please enter a display name for your account.');
      return;
    }

    setSubmitting(true);
    try {
      const session =
        mode === 'register'
          ? await aetherApi.register({ email: trimmedEmail, password, name: trimmedName })
          : await aetherApi.login({ email: trimmedEmail, password });
      onAuthenticated(session);
      setPassword('');
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.payload.message);
      } else {
        setErrorMessage('Authentication request failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-8 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'login' ? 'Sign in to AetherStream' : 'Create AetherStream account'}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md border border-[#F2F0EA]/14 bg-[#111318] p-7 sm:p-9"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication modal"
              className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center text-[#A1A2A6] transition-colors hover:text-[#F2F0EA]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
              {mode === 'login' ? 'Member Access' : 'New Membership'}
            </p>
            <h2 className="font-editorial text-[34px] font-medium leading-[1.05] text-[#F2F0EA]">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="mt-2 text-[13px] leading-[1.6] text-[#A1A2A6]">
              Sync your watchlist, viewing history, profiles, and regional preferences across
              sessions.
            </p>

            <div className="mt-6 flex gap-6 border-b border-[#F2F0EA]/10 pb-3">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMessage(null);
                }}
                className={`text-[12px] uppercase tracking-[0.1em] transition-colors ${
                  mode === 'login' ? 'font-medium text-[#C5A36A]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMessage(null);
                }}
                className={`text-[12px] uppercase tracking-[0.1em] transition-colors ${
                  mode === 'register'
                    ? 'font-medium text-[#C5A36A]'
                    : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] text-[#A1A2A6]"
                  >
                    Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Elena Vance"
                    className="h-11 w-full rounded-[2px] border border-[#F2F0EA]/16 bg-[#090A0D] px-3.5 text-[14px] text-[#F2F0EA] placeholder-[#A1A2A6]/50 focus:border-[#C5A36A] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] text-[#A1A2A6]"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="h-11 w-full rounded-[2px] border border-[#F2F0EA]/16 bg-[#090A0D] px-3.5 text-[14px] text-[#F2F0EA] placeholder-[#A1A2A6]/50 focus:border-[#C5A36A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] text-[#A1A2A6]"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="h-11 w-full rounded-[2px] border border-[#F2F0EA]/16 bg-[#090A0D] px-3.5 text-[14px] text-[#F2F0EA] placeholder-[#A1A2A6]/50 focus:border-[#C5A36A] focus:outline-none"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="border border-[#C5A36A]/45 bg-[#191B21] px-3.5 py-2.5 text-[13px] text-[#F2F0EA]"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 h-11 w-full rounded-[2px] bg-[#C5A36A] text-[12px] font-medium uppercase tracking-[0.14em] text-[#090A0D] transition-colors hover:bg-[#D4B680] disabled:opacity-50"
              >
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
