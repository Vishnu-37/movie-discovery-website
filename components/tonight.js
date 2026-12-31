'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Poster, RatingLabel, SampleBadge } from './ui';
import { TrailerButton, WatchlistButton, OttLogos } from './card-extras';
import { loadPrefs } from './preferences';
import { MOODS, RUNTIMES } from '@/lib/tonight';
import { PREF_LANGUAGES, OTT_SERVICES } from '@/lib/preferences';

function ChoiceGroup({ label, options, value, onChange }) {
  return (
    <fieldset className="mt-5">
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value} type="button" aria-pressed={active}
              onClick={() => onChange(active ? '' : option.value)}
              className={`chip !py-2 !px-3 text-sm font-semibold ${active ? '!border-amber !bg-amber !text-[#24122E]' : 'hover:border-amber'}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function TonightPicker() {
  const [mood, setMood] = useState('');
  const [language, setLanguage] = useState('');
  const [runtime, setRuntime] = useState('any');
  const [platform, setPlatform] = useState('');
  const [seed, setSeed] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Default language/platform from saved preferences.
  useEffect(() => {
    const prefs = loadPrefs();
    if (prefs.languages.length === 1) setLanguage(prefs.languages[0]);
    if (prefs.ott.length === 1) setPlatform(prefs.ott[0]);
  }, []);

  const suggest = async (nextSeed) => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ mood, language, runtime, platform, seed: String(nextSeed) });
      const res = await fetch(`/api/tonight?${qs}`);
      if (!res.ok) throw new Error('Could not load suggestions');
      setResult(await res.json());
      setSeed(nextSeed);
    } catch {
      setError('Suggestions could not be loaded right now — please try again.');
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="card p-5 sm:p-6">
        <ChoiceGroup label="Mood" value={mood} onChange={setMood}
          options={MOODS.map((m) => ({ value: m.id, label: m.label }))} />
        <ChoiceGroup label="Language" value={language} onChange={setLanguage}
          options={PREF_LANGUAGES.map((l) => ({ value: l, label: l }))} />
        <ChoiceGroup label="Time you have" value={runtime} onChange={(v) => setRuntime(v || 'any')}
          options={RUNTIMES.map((r) => ({ value: r.id, label: r.label }))} />
        <ChoiceGroup label="Platform" value={platform} onChange={setPlatform}
          options={OTT_SERVICES.map((s) => ({ value: s.name, label: s.name }))} />
        <div className="flex flex-wrap gap-3 mt-6">
          <button type="button" className="btn-primary" disabled={loading} onClick={() => suggest(0)}>
            {loading ? 'Finding films…' : '🍿 Suggest 3 films'}
          </button>
          {result?.picks?.length > 0 && (
            <button type="button" className="btn-ghost" disabled={loading} onClick={() => suggest(seed + 1)}>
              🔀 Show 3 more
            </button>
          )}
        </div>
        <p className="text-xs opacity-60 mt-3">
          Picks come from real catalogue/TMDB data. Runtime and platform are checked
          server-side (India availability via JustWatch); when TMDB doesn’t list them,
          the reason says so instead of guessing.
        </p>
      </div>

      {error && <p className="card p-5 text-sm mt-6" role="alert">{error}</p>}
      {result && result.picks.length === 0 && (
        <p className="card p-6 text-center mt-6" role="status">
          No films match that combination yet — try another mood, language or platform.
        </p>
      )}
      {result?.picks?.length > 0 && (
        <section className="mt-8" aria-label="Tonight's suggestions">
          <h2 className="font-display text-2xl">Tonight’s 3 picks</h2>
          <p className="text-sm opacity-70 mt-1">{result.total} film{result.total === 1 ? '' : 's'} matched — here are 3 strong ones.</p>
          <div className="grid gap-4 sm:grid-cols-3 mt-4">
            {result.picks.map(({ movie, reasons }) => (
              <article key={movie.id} className="card overflow-hidden">
                <Link href={`/movie/${movie.id}`} className="block" aria-label={movie.title}>
                  <Poster movie={movie} />
                </Link>
                <div className="p-4">
                  <Link href={`/movie/${movie.id}`} className="font-display text-lg leading-tight hover:text-amber">
                    {movie.title}
                  </Link>
                  {movie.sample && <SampleBadge className="ml-2" />}
                  <p className="text-xs opacity-70 mt-1">
                    {movie.year} · {movie.language} · {movie.genres.join(', ')}
                  </p>
                  <p className="text-xs opacity-80 mt-1"><RatingLabel movie={movie} /></p>
                  <ul className="text-sm mt-3 space-y-1">
                    {reasons.map((reason) => <li key={reason}>✓ {reason}</li>)}
                  </ul>
                  <div className="mt-3 space-y-1.5">
                    <OttLogos movie={movie} />
                    <p className="flex flex-wrap gap-x-3 gap-y-1">
                      <TrailerButton movie={movie} compact />
                      <WatchlistButton movie={movie} />
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
