'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function api(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export default function AdminPanel({ movies, news }) {
  const router = useRouter();
  const [movieId, setMovieId] = useState(movies[0]?.id || '');
  const movie = movies.find((m) => m.id === movieId);
  const [triviaText, setTriviaText] = useState('');
  const [triviaSource, setTriviaSource] = useState('');
  const [triviaUrl, setTriviaUrl] = useState('');
  const [fixTitle, setFixTitle] = useState('');
  const [fixSynopsis, setFixSynopsis] = useState('');
  const [msg, setMsg] = useState('');

  const run = async (body, done) => {
    try {
      await api('/api/admin', body);
      setMsg(done);
      router.refresh();
    } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="space-y-8">
      {msg && <p className="card p-4 text-amber font-semibold" role="status">{msg}</p>}

      <section className="card p-6" aria-label="Edit trivia and fix data">
        <h2 className="font-display text-xl">Edit trivia / fix wrong data</h2>
        <div className="mt-4">
          <label className="label" htmlFor="admin-movie">Film</label>
          <select id="admin-movie" className="input" value={movieId} onChange={(e) => setMovieId(e.target.value)}>
            {movies.map((m) => <option key={m.id} value={m.id}>{m.title} ({m.year})</option>)}
          </select>
        </div>
        {movie && (
          <div className="mt-3 text-sm opacity-80">
            Current trivia: {(movie.trivia || []).map((t) => t.text).join(' ') || 'None'}
          </div>
        )}
        <form className="mt-4 space-y-3" onSubmit={(e) => {
          e.preventDefault();
          run({ action: 'set-trivia', movieId, trivia: [{ text: triviaText, source: triviaSource, sourceUrl: triviaUrl }] },
            'Trivia saved — check the movie page.');
        }}>
          <div><label className="label" htmlFor="trivia-text">Trivia (source required — never publish unsourced trivia)</label>
            <textarea id="trivia-text" className="input" rows={2} required value={triviaText} onChange={(e) => setTriviaText(e.target.value)} /></div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label" htmlFor="trivia-source">Source name</label>
              <input id="trivia-source" className="input" required value={triviaSource} onChange={(e) => setTriviaSource(e.target.value)} /></div>
            <div><label className="label" htmlFor="trivia-url">Source URL</label>
              <input id="trivia-url" className="input" type="url" required placeholder="https://…" value={triviaUrl} onChange={(e) => setTriviaUrl(e.target.value)} /></div>
          </div>
          <button type="submit" className="btn-primary">Save trivia</button>
        </form>

        <form className="mt-6 space-y-3 border-t border-black/10 dark:border-line pt-5" onSubmit={(e) => {
          e.preventDefault();
          run({ action: 'correct-movie', movieId, correction: { title: fixTitle || undefined, synopsis: fixSynopsis || undefined } },
            'Correction saved — check the movie page.');
        }}>
          <div><label className="label" htmlFor="fix-title">Corrected title (leave blank to keep)</label>
            <input id="fix-title" className="input" value={fixTitle} onChange={(e) => setFixTitle(e.target.value)} /></div>
          <div><label className="label" htmlFor="fix-synopsis">Corrected synopsis (leave blank to keep)</label>
            <textarea id="fix-synopsis" className="input" rows={2} value={fixSynopsis} onChange={(e) => setFixSynopsis(e.target.value)} /></div>
          <button type="submit" className="btn-ghost">Save correction</button>
        </form>
      </section>

      <section className="card p-6" aria-label="Verify news">
        <h2 className="font-display text-xl">Verify news</h2>
        <p className="text-sm opacity-70 mt-1">Only official studio, distributor or verified-source items should be marked verified. Each item keeps its link and timestamp.</p>
        <ul className="mt-4 space-y-3">
          {news.length === 0 && <li className="text-sm opacity-60">No news items awaiting verification.</li>}
          {news.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-3 text-sm border-b border-black/5 dark:border-line pb-3">
              <span className="flex-1 min-w-52">
                <a href={n.url} className="font-semibold hover:text-amber">{n.title}</a>
                <span className="block opacity-60">{n.source} · {new Date(n.timestamp).toLocaleString('en-IN')}{n.sample ? ' · sample' : ''}</span>
              </span>
              <span className={n.verified ? 'chip !border-amber text-amber' : 'chip'}>{n.verified ? 'Verified' : 'Unverified'}</span>
              <button type="button" className="btn-ghost !py-1.5"
                onClick={() => run({ action: 'verify-news', newsId: n.id, verified: !n.verified }, `News ${n.verified ? 'unverified' : 'verified'}.`)}>
                {n.verified ? 'Unverify' : 'Mark verified'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
