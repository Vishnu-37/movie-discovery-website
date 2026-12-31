'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Fired after sign-in / sign-up / sign-out so the header account menu,
// movie actions, reminders and reviews re-check the session immediately
// instead of showing stale signed-in/out state until a full reload.
export const AUTH_CHANGED_EVENT = 'mdw:auth-changed';
export function notifyAuthChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function PasswordField({ id, label, value, onChange, autoComplete, error, hint }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="input pr-16"
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={`${show ? 'Hide' : 'Show'} password`}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold px-2 py-1 opacity-70 hover:opacity-100 hover:text-amber"
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && !error && <p id={`${id}-hint`} className="text-xs opacity-60 mt-1">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-xs text-red-500 mt-1" role="alert">{error}</p>}
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

export function AuthForm({ googleEnabled = false }) {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const next = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')
    ? nextParam
    : '/watchlist';
  const [mode, setMode] = useState(searchParams.get('mode') === 'signup' ? 'signup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(
    searchParams.get('error') === 'google'
      ? 'Google sign-in didn’t complete. Please try again, or sign in with your email and password.'
      : ''
  );
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const router = useRouter();

  useEffect(() => {
    api('/api/auth/me')
      .then((d) => setCurrentUser(d.user))
      .catch(() => setCurrentUser(null));
  }, []);

  const switchMode = (m) => {
    setMode(m);
    setErrors({});
    setFormError('');
    setSuccess('');
  };

  const validate = () => {
    const e = {};
    if (mode === 'signup' && name.trim().length < 2) e.name = 'Please enter your name.';
    if (!EMAIL_RE.test(email.trim())) e.email = 'Please enter a valid email address.';
    if (!password) e.password = 'Please enter your password.';
    else if (mode === 'signup' && password.length < 8) e.password = 'Use at least 8 characters.';
    if (mode === 'signup' && confirm !== password) e.confirm = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setFormError('');
    setSuccess('');
    if (!validate()) return;
    setBusy(true);
    try {
      await api(mode === 'login' ? '/api/auth/login' : '/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      notifyAuthChanged();
      setSuccess(mode === 'login' ? 'Welcome back! Taking you in…' : 'Account created — welcome!');
      router.push(next);
      router.refresh();
    } catch (err) {
      setFormError(err.message);
      setBusy(false);
    }
  };

  if (currentUser) {
    return (
      <div className="card p-8 max-w-md mx-auto text-center space-y-4">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber text-[#24122E] font-display text-2xl font-bold" aria-hidden="true">
          {currentUser.name?.trim()?.[0]?.toUpperCase() || '?'}
        </span>
        <div>
          <h2 className="font-display text-2xl">You&apos;re signed in</h2>
          <p className="text-sm opacity-70 mt-1">{currentUser.name} · {currentUser.email}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/watchlist" className="btn-primary">Go to My List</Link>
          <Link href={`/profile/${currentUser.id}`} className="btn-ghost">My profile</Link>
          {currentUser.role === 'admin' && <Link href="/admin" className="btn-ghost">Admin panel</Link>}
          <button
            type="button"
            className="btn-ghost"
            onClick={async () => {
              try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* still sign out locally */ }
              setCurrentUser(null);
              notifyAuthChanged();
              router.refresh();
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6 sm:p-8 max-w-md mx-auto shadow-lg">
      <div className="grid grid-cols-2 rounded-full border border-black/15 dark:border-line p-1" role="tablist" aria-label="Sign in or create account">
        {[['login', 'Sign in'], ['signup', 'Create account']].map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`rounded-full py-2 text-sm font-semibold transition ${mode === m ? 'bg-amber text-[#24122E]' : 'opacity-70 hover:opacity-100'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <h2 className="font-display text-2xl mt-6">
        {mode === 'login' ? 'Welcome back' : 'Join Movie Discovery'}
      </h2>
      <p className="text-sm opacity-70 mt-1">
        {mode === 'login'
          ? 'Sign in for your watchlist, reviews, ratings and alerts.'
          : 'Create a free account to save films, write reviews and get alerts.'}
      </p>

      {googleEnabled && (
        <>
          <a
            href={`/api/auth/google?next=${encodeURIComponent(next)}`}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-full border border-black/20 dark:border-line bg-white dark:bg-panel2 px-4 py-3 text-sm font-semibold text-black dark:text-white hover:border-amber transition"
          >
            <GoogleIcon />
            Continue with Google
          </a>
          <div className="flex items-center gap-3 mt-5" aria-hidden="true">
            <span className="h-px flex-1 bg-black/15 dark:bg-line" />
            <span className="text-xs uppercase tracking-wide opacity-60">or</span>
            <span className="h-px flex-1 bg-black/15 dark:bg-line" />
          </div>
        </>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {mode === 'signup' && (
          <div>
            <label className="label" htmlFor="auth-name">Full name</label>
            <input
              id="auth-name" className="input" value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name" placeholder="Your name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'auth-name-error' : undefined}
            />
            {errors.name && <p id="auth-name-error" className="text-xs text-red-500 mt-1" role="alert">{errors.name}</p>}
          </div>
        )}
        <div>
          <label className="label" htmlFor="auth-email">Email</label>
          <input
            id="auth-email" type="email" className="input" value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" placeholder="you@example.com" inputMode="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'auth-email-error' : undefined}
          />
          {errors.email && <p id="auth-email-error" className="text-xs text-red-500 mt-1" role="alert">{errors.email}</p>}
        </div>
        <PasswordField
          id="auth-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          error={errors.password}
          hint={mode === 'signup' ? 'At least 8 characters.' : undefined}
        />
        <p className="text-right -mt-2">
          <Link href="/forgot-password" className="text-sm font-semibold text-amber hover:underline">
            Forgot password?
          </Link>
        </p>
        {mode === 'signup' && (
          <PasswordField
            id="auth-confirm"
            label="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            error={errors.confirm}
          />
        )}
        {formError && (
          <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2" role="alert">
            {formError}
          </p>
        )}
        {success && (
          <p className="text-sm text-green-600 dark:text-green-400 bg-green-500/10 border border-green-500/30 rounded-xl px-3 py-2" role="status">
            {success}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full !py-3 disabled:opacity-60">
          {busy
            ? (mode === 'login' ? 'Signing in…' : 'Creating account…')
            : (mode === 'login' ? 'Sign in' : 'Create account')}
        </button>
      </form>

      <p className="text-xs text-center opacity-60 mt-5">
        By continuing, you agree to our{' '}
        <Link href="/privacy" className="font-semibold text-amber hover:underline">Privacy Policy</Link>.
      </p>
      <p className="text-sm text-center opacity-70 mt-3">
        {mode === 'login' ? (
          <>New here?{' '}
            <button type="button" className="font-semibold text-amber hover:underline" onClick={() => switchMode('signup')}>
              Create an account
            </button>
          </>
        ) : (
          <>Already have an account?{' '}
            <button type="button" className="font-semibold text-amber hover:underline" onClick={() => switchMode('login')}>
              Sign in
            </button>
          </>
        )}
      </p>
    </div>
  );
}

/** Forgot-password form: enumeration-safe, always the same success copy. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    if (!EMAIL_RE.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      const data = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setSent(data.message || "If an account exists for that email, we've sent a reset link.");
    } catch {
      // Keep the same generic copy even on a network hiccup.
      setSent("If an account exists for that email, we've sent a reset link. It expires in 1 hour — please check your inbox (and spam folder).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-6 sm:p-8 max-w-md mx-auto shadow-lg">
      <h2 className="font-display text-2xl">Forgot your password?</h2>
      <p className="text-sm opacity-70 mt-1">
        Enter the email you signed up with and we&apos;ll send you a link
        to choose a new password.
      </p>
      {sent ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-green-600 dark:text-green-400 bg-green-500/10 border border-green-500/30 rounded-xl px-3 py-2" role="status">
            {sent}
          </p>
          <Link href="/login" className="btn-primary w-full !py-3">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email" type="email" className="input" value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email" placeholder="you@example.com" inputMode="email"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'forgot-email-error' : undefined}
            />
            {error && <p id="forgot-email-error" className="text-xs text-red-500 mt-1" role="alert">{error}</p>}
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full !py-3 disabled:opacity-60">
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="text-sm text-center opacity-70 mt-5">
        Remembered it?{' '}
        <Link href="/login" className="font-semibold text-amber hover:underline">Sign in</Link>
        {' '}· New here?{' '}
        <Link href="/login?mode=signup" className="font-semibold text-amber hover:underline">Create an account</Link>
      </p>
    </div>
  );
}

/** Reset-password form (from the emailed link: /reset-password?token=…). */
export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (!token) {
    return (
      <div className="card p-6 sm:p-8 max-w-md mx-auto shadow-lg text-center space-y-4">
        <h2 className="font-display text-2xl">Reset link missing</h2>
        <p className="text-sm opacity-70">
          This page needs the reset link from your email. Request a fresh
          one and open it within 1 hour.
        </p>
        <Link href="/forgot-password" className="btn-primary w-full !py-3">Request a reset link</Link>
      </div>
    );
  }

  const submit = async (ev) => {
    ev.preventDefault();
    setFormError('');
    const e = {};
    if (password.length < 8) e.password = 'Use at least 8 characters.';
    if (confirm !== password) e.confirm = 'Passwords do not match.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
      setTimeout(() => { router.push('/login'); router.refresh(); }, 1600);
    } catch (err) {
      setFormError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="card p-6 sm:p-8 max-w-md mx-auto shadow-lg">
      <h2 className="font-display text-2xl">Choose a new password</h2>
      <p className="text-sm opacity-70 mt-1">
        Set a new password for your account. You&apos;ll be signed out
        everywhere else.
      </p>
      {done ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-green-600 dark:text-green-400 bg-green-500/10 border border-green-500/30 rounded-xl px-3 py-2" role="status">
            Password updated. Taking you to sign in…
          </p>
          <Link href="/login" className="btn-primary w-full !py-3">Sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <PasswordField
            id="reset-password" label="New password" value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" error={errors.password}
            hint="At least 8 characters."
          />
          <PasswordField
            id="reset-confirm" label="Confirm new password" value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" error={errors.confirm}
          />
          {formError && (
            <p className="text-sm text-red-500 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full !py-3 disabled:opacity-60">
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}
      <p className="text-sm text-center opacity-70 mt-5">
        Link expired?{' '}
        <Link href="/forgot-password" className="font-semibold text-amber hover:underline">
          Request a new reset link
        </Link>
      </p>
    </div>
  );
}

/** Header account area: Sign in / Create account, or avatar + menu. */
export function AccountMenu() {
  const [user, setUser] = useState(undefined);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();

  const reload = useCallback(() => {
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);
  // Re-check on navigation (incl. back-button returns and the Google
  // OAuth redirect landing) and whenever auth changes in this tab.
  useEffect(() => { reload(); }, [reload, pathname]);
  useEffect(() => {
    window.addEventListener(AUTH_CHANGED_EVENT, reload);
    window.addEventListener('focus', reload);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, reload);
      window.removeEventListener('focus', reload);
    };
  }, [reload]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (user === undefined) return <span className="text-sm opacity-50" aria-hidden="true">…</span>;
  if (!user) {
    return (
      <span className="flex items-center gap-2">
        <Link href="/login" className="btn-ghost !px-3.5 !py-2">Sign in</Link>
        <Link href="/login?mode=signup" className="btn-primary !px-3.5 !py-2 hidden sm:inline-flex">Create account</Link>
      </span>
    );
  }
  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className="flex items-center gap-2 rounded-full border border-black/15 dark:border-line pl-1 pr-3 py-1 hover:border-amber"
      >
        {user.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.picture} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber text-[#24122E] font-bold" aria-hidden="true">
            {user.name?.trim()?.[0]?.toUpperCase() || '?'}
          </span>
        )}
        <span className="text-sm font-semibold max-w-[7rem] truncate hidden sm:block">{user.name}</span>
        <span aria-hidden="true" className="text-xs opacity-60">▾</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 card p-2 shadow-xl z-50"
        >
          <p className="px-3 py-2 text-xs opacity-60 truncate">{user.email}</p>
          <Link href={`/profile/${user.id}`} role="menuitem" onClick={() => setOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-black/5 dark:hover:bg-panel2">
            My profile
          </Link>
          <Link href="/watchlist" role="menuitem" onClick={() => setOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-black/5 dark:hover:bg-panel2">
            My List
          </Link>
          {user.role === 'admin' && (
            <Link href="/admin" role="menuitem" onClick={() => setOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-semibold hover:bg-black/5 dark:hover:bg-panel2">
              Admin panel
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            className="block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold hover:bg-black/5 dark:hover:bg-panel2"
            onClick={async () => {
              setOpen(false);
              try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* still sign out locally */ }
              setUser(null);
              notifyAuthChanged();
              router.push('/');
              router.refresh();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
