'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Poster, SampleBadge, ChennaiShowtimes } from './ui';
import { SAMPLE_SHOWTIMES_NOTE } from '@/lib/chennai-theatres';

const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
];

export default function WhereWatch({ movies, sampleMode }) {
  const [country, setCountry] = useState('IN');
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () => movies.filter((m) => m.title.toLowerCase().includes(query.toLowerCase())),
    [movies, query]
  );
  return (
    <div>
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-52">
          <label className="label" htmlFor="ww-search">Search a film</label>
          <input id="ww-search" className="input" placeholder="e.g. Velvet City" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ww-country">Country</label>
          <select id="ww-country" className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
      </div>
      {sampleMode ? (
        <p className="mt-4 text-sm card p-4">
          <SampleBadge /> <span className="ml-2">Provider and cinema listings below are sample placeholders.
          Real availability (TMDB / JustWatch) and licensed showtimes appear once those services are connected.</span>
        </p>
      ) : (
        <p className="mt-4 text-sm card p-4">
          <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber text-black">
            Sample showtimes
          </span>{' '}
          <span className="ml-1">{SAMPLE_SHOWTIMES_NOTE} Streaming availability is real TMDB / JustWatch data.</span>
        </p>
      )}
      <div className="mt-6 space-y-4">
        {filtered.length === 0 && <p className="card p-6 text-center" role="status">No films match “{query}”.</p>}
        {filtered.map((m) => {
          const p = m.providers?.[country] || { stream: [], rent: [], buy: [] };
          const inTheatres = m.status === 'now-playing';
          return (
            <article key={m.id} className="card p-4 flex gap-4">
              <div className="w-20 shrink-0"><Poster movie={m} className="aspect-[2/3] w-full" /></div>
              <div className="min-w-0 flex-1">
                <Link href={`/movie/${m.id}`} className="font-display text-lg hover:text-amber">{m.title}</Link>
                <span className="text-sm opacity-70"> ({m.year})</span>
                {m.sample && <SampleBadge className="ml-2" />}
                {inTheatres && (
                  <p className="mt-2 text-sm font-semibold text-amber">In theatres now</p>
                )}
                <dl className="mt-2 grid sm:grid-cols-3 gap-3 text-sm">
                  {['stream', 'rent', 'buy'].map((kind) => (
                    <div key={kind}>
                      <dt className="label !mb-1 capitalize">{kind}</dt>
                      <dd>{p[kind]?.length ? p[kind].join(', ') : <span className="opacity-50">Not available</span>}</dd>
                    </div>
                  ))}
                </dl>
                <ChennaiShowtimes movie={m} compact />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
