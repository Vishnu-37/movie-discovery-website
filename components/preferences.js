'use client';
// Language + OTT preference picker. Choices save once in the browser
// (localStorage) and filter the homepage; Reset clears them. Signed-in
// users also get their favourite languages saved to their profile.
import { useCallback, useEffect, useState } from 'react';
import {
  PREFS_KEY, PREFS_EVENT, PREF_LANGUAGES, OTT_SERVICES,
  sanitizePrefs, emptyPrefs,
} from '@/lib/preferences';

export function loadPrefs() {
  try {
    return sanitizePrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || 'null'));
  } catch {
    return emptyPrefs();
  }
}

export function savePrefs(prefs) {
  const clean = sanitizePrefs(prefs);
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(clean)); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: clean }));
  // Best-effort: mirror favourite languages onto the signed-in profile.
  if (clean.languages.length) {
    fetch('/api/users/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favouriteLanguages: clean.languages }),
    }).catch(() => {});
  }
  return clean;
}

export function usePreferences() {
  const [prefs, setPrefs] = useState(emptyPrefs);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setPrefs(loadPrefs());
    setReady(true);
    const onChange = (e) => setPrefs(sanitizePrefs(e.detail));
    window.addEventListener(PREFS_EVENT, onChange);
    return () => window.removeEventListener(PREFS_EVENT, onChange);
  }, []);
  return [prefs, ready];
}

function ChipGroup({ label, options, selected, onToggle }) {
  return (
    <fieldset className="mt-4">
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option} type="button" aria-pressed={active}
              onClick={() => onToggle(option)}
              className={`chip !py-1.5 !px-3 text-xs font-semibold ${active ? '!border-amber !bg-amber !text-[#24122E]' : 'hover:border-amber'}`}
            >
              {active ? '✓ ' : ''}{option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PreferencesPicker({ compact = false }) {
  const [prefs, ready] = usePreferences();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyPrefs);
  const hasPrefs = prefs.languages.length > 0 || prefs.ott.length > 0;

  const start = () => { setDraft(prefs); setOpen(true); };
  const toggle = (key) => (value) => setDraft((d) => ({
    ...d,
    [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value],
  }));
  const apply = () => { savePrefs(draft); setOpen(false); };
  const reset = useCallback(() => { savePrefs(emptyPrefs()); setDraft(emptyPrefs()); setOpen(false); }, []);

  return (
    <div className={compact ? '' : 'card p-5 mt-6'} aria-label="Your preferences">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg">🎯 Your languages &amp; OTT</p>
          <p className="text-sm opacity-70 mt-0.5">
            {hasPrefs
              ? <>Showing {[prefs.languages.join(', '), prefs.ott.join(', ')].filter(Boolean).join(' · ')} first. Saved in this browser.</>
              : 'Pick once — the homepage filters to your languages and streaming services.'}
          </p>
        </div>
        <button type="button" onClick={open ? () => setOpen(false) : start} className="btn-primary text-sm" aria-expanded={open}>
          {hasPrefs ? 'Change preferences' : 'Choose preferences'}
        </button>
        {hasPrefs && (
          <button type="button" onClick={reset} className="btn-ghost text-sm">Reset — show all</button>
        )}
      </div>
      {open && (
        <div>
          <ChipGroup label="Languages you watch" options={PREF_LANGUAGES} selected={draft.languages} onToggle={toggle('languages')} />
          <ChipGroup label="OTT services you have" options={OTT_SERVICES.map((s) => s.name)} selected={draft.ott} onToggle={toggle('ott')} />
          <p className="text-xs opacity-60 mt-3">
            Films stream-checked in India (TMDB / JustWatch) must be on a chosen service;
            films not checked yet are never hidden as “unavailable”. Theatres and
            coming-soon rows filter by language only.
          </p>
          <div className="flex flex-wrap gap-3 mt-4">
            <button type="button" onClick={apply} className="btn-primary text-sm">Save preferences</button>
            <button type="button" onClick={reset} className="btn-ghost text-sm">Reset — show all</button>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost text-sm">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
