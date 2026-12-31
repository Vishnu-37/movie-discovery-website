'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AUTH_CHANGED_EVENT, notifyAuthChanged } from './auth';

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function ThemeToggle() {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    const saved = localStorage.getItem('mdw-theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('mdw-theme', next ? 'dark' : 'light');
  };
  return (
    <button type="button" onClick={toggle} className="btn-ghost !px-3 !py-2" aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>
      {dark ? '☀ Light' : '☾ Dark'}
    </button>
  );
}

// Polls /api/updates; when the server version changes, refreshes the page
// data in place (no full reload) and shows a small notice.
export function LiveUpdates() {
  const router = useRouter();
  const [lastUpdated, setLastUpdated] = useState(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let version = null;
    let alive = true;
    const check = async () => {
      try {
        const data = await api('/api/updates');
        if (!alive) return;
        setLastUpdated(data.lastUpdated);
        if (version !== null && data.version !== version) {
          setNotice('New updates loaded');
          router.refresh();
          setTimeout(() => alive && setNotice(''), 4000);
        }
        version = data.version;
      } catch { /* keep polling quietly */ }
    };
    check();
    const id = setInterval(check, 30000);
    return () => { alive = false; clearInterval(id); };
  }, [router]);
  return (
    <span className="text-xs opacity-70" aria-live="polite">
      {notice ? <span className="text-amber font-semibold">{notice} · </span> : null}
      Last updated:{' '}
      {lastUpdated
        ? new Date(lastUpdated).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })
        : '—'}
    </span>
  );
}

function useUserState() {
  const [state, setState] = useState(null);
  const reload = useCallback(async () => {
    try { setState(await api('/api/auth/me')); } catch { setState({ user: null, watchlist: [], ratings: {}, alerts: [], reminders: [] }); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    window.addEventListener(AUTH_CHANGED_EVENT, reload);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, reload);
  }, [reload]);
  return [state, reload];
}

export function MovieActions({ movieId, upcoming }) {
  const [state, reload] = useUserState();
  const [msg, setMsg] = useState('');
  const router = useRouter();
  if (!state) return <p className="text-sm opacity-60">Loading your list…</p>;
  if (!state.user) {
    return (
      <div className="flex flex-wrap gap-3 items-center">
        <a href={`/login?next=${encodeURIComponent(`/movie/${movieId}`)}`} className="btn-primary">Sign in to save &amp; rate</a>
        <span className="text-sm opacity-70">Watchlist, ratings, reviews and alerts.</span>
      </div>
    );
  }
  const inWatchlist = state.watchlist.includes(movieId);
  const reminded = state.reminders.includes(movieId);
  const alertTypes = state.alerts.filter((a) => a.movieId === movieId).map((a) => a.type);
  const myRating = state.ratings[movieId] || 0;

  const act = async (path, body, done) => {
    try {
      await api(path, { method: 'POST', body: JSON.stringify(body) });
      setMsg(done);
      await reload();
      router.refresh();
    } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" className={inWatchlist ? 'btn-primary' : 'btn-ghost'}
          onClick={() => act('/api/watchlist', { movieId }, inWatchlist ? 'Removed from watchlist' : 'Added to watchlist')}>
          {inWatchlist ? '✓ In watchlist' : '+ Watchlist'}
        </button>
        {upcoming && (
          <button type="button" className={reminded ? 'btn-primary' : 'btn-ghost'}
            onClick={() => act('/api/reminders', { movieId }, reminded ? 'Reminder removed' : 'We will remind you on release')}>
            {reminded ? '🔔 Reminder set' : 'Remind me'}
          </button>
        )}
        <button type="button" className={alertTypes.includes('trailer') ? 'btn-primary' : 'btn-ghost'}
          onClick={() => act('/api/alerts', { movieId, type: 'trailer' }, 'Trailer alert toggled')}>
          {alertTypes.includes('trailer') ? '✓ Trailer alerts on' : 'Alert: new trailer'}
        </button>
        <button type="button" className={alertTypes.includes('ott') ? 'btn-primary' : 'btn-ghost'}
          onClick={() => act('/api/alerts', { movieId, type: 'ott' }, 'OTT alert toggled')}>
          {alertTypes.includes('ott') ? '✓ OTT alerts on' : 'Alert: arrives on OTT'}
        </button>
      </div>
      <div className="flex items-center gap-2" role="group" aria-label="Your rating">
        <span className="text-sm font-semibold">Your rating:</span>
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
            aria-pressed={myRating === star}
            className={`text-2xl leading-none ${star <= myRating ? 'text-amber' : 'opacity-40'}`}
            onClick={() => act('/api/ratings', { movieId, stars: star }, `Rated ${star}/5`)}>
            ★
          </button>
        ))}
      </div>
      {msg && <p className="text-sm text-amber" role="status">{msg}</p>}
    </div>
  );
}

// Compact "Remind me" for release-slate rows. Shares one /api/auth/me
// fetch across all instances on the page.
let mePromise = null;
function fetchMe() {
  if (!mePromise) mePromise = api('/api/auth/me').catch(() => ({ user: null }));
  return mePromise;
}

export function RemindMeButton({ movieId, movieTitle }) {
  const [state, setState] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let alive = true;
    const load = () => fetchMe().then((s) => alive && setState(s));
    load();
    const onAuth = () => { mePromise = null; load(); };
    window.addEventListener(AUTH_CHANGED_EVENT, onAuth);
    return () => { alive = false; window.removeEventListener(AUTH_CHANGED_EVENT, onAuth); };
  }, []);
  if (!state) return <span className="text-xs opacity-60">Remind me…</span>;
  if (!state.user) {
    return (
      <a href={`/login?next=${encodeURIComponent(`/movie/${movieId}`)}`}
        className="btn-ghost !px-3 !py-1.5 text-xs"
        aria-label={`Sign in to set a release reminder for ${movieTitle || 'this film'}`}>
        🔔 Remind me
      </a>
    );
  }
  const reminded = state.reminders.includes(movieId);
  const toggle = async () => {
    try {
      const data = await api('/api/reminders', { method: 'POST', body: JSON.stringify({ movieId }) });
      mePromise = null;
      setState(await fetchMe());
      setMsg(data.added ? 'Reminder set' : 'Reminder removed');
    } catch (e) { setMsg(e.message); }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={toggle}
        className={`${reminded ? 'btn-primary' : 'btn-ghost'} !px-3 !py-1.5 text-xs`}
        aria-pressed={reminded}
        aria-label={`${reminded ? 'Remove' : 'Set'} release reminder for ${movieTitle || 'this film'}`}>
        {reminded ? '🔔 Reminder set' : '🔔 Remind me'}
      </button>
      {msg && <span className="text-xs text-amber" role="status">{msg}</span>}
    </span>
  );
}

export function Countdown({ releaseDate }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  if (!releaseDate) return <span>Date TBA</span>;
  const diff = new Date(releaseDate + 'T00:00:00') - now;
  if (diff <= 0) return <span>Out now</span>;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  return <span>{days}d {hours}h to go</span>;
}

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn-ghost" disabled={busy}
      onClick={async () => {
        setBusy(true);
        try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* still sign out locally */ }
        notifyAuthChanged();
        router.push('/');
        router.refresh();
      }}>
      {busy ? 'Logging out…' : 'Log out'}
    </button>
  );
}
