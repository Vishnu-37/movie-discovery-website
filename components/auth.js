'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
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

export function AuthForm() {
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
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [currentUser, setCurrentUser] = useState(undefined); // undefined = loading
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
      setSuccess(mode === 'login' ? 'Welcome back! Taking you in…' : 'Account created — welcome!');
      router.push(next);
      router.refresh();
    } catch (err) {
      setFormError(err.message);
      setBusy(false);
    }
  };

  if (currentUser === undefined) {
    return <p className="text-center text-sm opacity-60 py-10">Loading…</p>;
  }
  if (currentUser) {
    return (
      <div className="card p-8 max-w-md mx-auto text-center space-y-4">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber text-black font-display text-2xl font-bold" aria-hidden="true">
          {currentUser.name?.trim()?.[0]?.toUpperCase() || '?'}
        </span>
        <div>
          <h2 className="font-display text-2xl">You&apos;re signed in</h2>
          <p className="text-sm opacity-70 mt-1">{currentUser.name} · {currentUser.email}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/watchlist" className="btn-primary">Go to My List</Link>
          {currentUser.role === 'admin' && <Link href="/admin" className="btn-ghost">Admin panel</Link>}
          <button
            type="button"
            className="btn-ghost"
            onClick={async () => {
              await api('/api/auth/logout', { method: 'POST' });
              setCurrentUser(null);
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
            className={`rounded-full py-2 text-sm font-semibold transition ${mode === m ? 'bg-amber text-black' : 'opacity-70 hover:opacity-100'}`}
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

      <p className="text-sm text-center opacity-70 mt-5">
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

/** Header account area: Sign in / Create account, or avatar + menu. */
export function AccountMenu() {
  const [user, setUser] = useState(undefined);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const router = useRouter();

  const reload = useCallback(() => {
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);
  useEffect(() => { reload(); }, [reload]);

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
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber text-black font-bold" aria-hidden="true">
          {user.name?.trim()?.[0]?.toUpperCase() || '?'}
        </span>
        <span className="text-sm font-semibold max-w-[7rem] truncate hidden sm:block">{user.name}</span>
        <span aria-hidden="true" className="text-xs opacity-60">▾</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 card p-2 shadow-xl z-50"
        >
          <p className="px-3 py-2 text-xs opacity-60 truncate">{user.email}</p>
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
              await api('/api/auth/logout', { method: 'POST' });
              setUser(null);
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
