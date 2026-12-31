'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Poster, SampleBadge } from './ui';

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
      {sampleMode && (
        <p className="mt-4 text-sm card p-4">
          <SampleBadge /> <span className="ml-2">Provider and cinema listings below are sample placeholders.
          Real availability (TMDB / JustWatch) and licensed showtimes appear once those services are connected.</span>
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
                {inTheatres ? (
                  <div className="mt-2">
                    <p className="text-sm font-semibold text-amber">In theatres {sampleMode && '(sample listings)'}</p>
                    <ul className="mt-1 space-y-1 text-sm">
                      {(m.cinemas || []).map((c) => (
                        <li key={c.name} className="flex flex-wrap gap-x-3">
                          <span>{c.name} · {c.distanceKm} km</span>
                          <span className="opacity-70">{c.shows.join(' · ')}</span>
                          <a href={c.bookingUrl} className="text-amber font-semibold" aria-label={`Book ${m.title} at ${c.name} (sample link)`}>Book</a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <dl className="mt-2 grid sm:grid-cols-3 gap-3 text-sm">
                    {['stream', 'rent', 'buy'].map((kind) => (
                      <div key={kind}>
                        <dt className="label !mb-1 capitalize">{kind}</dt>
                        <dd>{p[kind]?.length ? p[kind].join(', ') : <span className="opacity-50">Not available</span>}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
