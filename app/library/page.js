import { getCatalog, dataMode, searchTmdb } from '@/lib/catalog';
import { searchMovies, filterOptions } from '@/lib/search';
import { libraryPool } from '@/lib/languages';
import { MovieCard, EmptyState, SampleBadge } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Library — Movie Discovery' };

export default async function LibraryPage({ searchParams }) {
  const params = {
    q: searchParams.q || '',
    decade: searchParams.decade || '',
    year: searchParams.year || '',
    genre: searchParams.genre || '',
    language: searchParams.language || '',
    country: searchParams.country || '',
    minRating: searchParams.minRating || '',
  };
  let catalog = await getCatalog();
  // In live mode, a text search also queries TMDB directly so the library
  // covers far more than the locally cached catalogue.
  if (dataMode() === 'tmdb' && params.q) {
    try {
      const found = await searchTmdb(params.q);
      const ids = new Set(catalog.map((m) => m.id));
      catalog = [...catalog, ...found.filter((m) => !ids.has(m.id))];
    } catch { /* local index still answers */ }
  }
  // Released films plus the announced 2027 slate, so the year filter
  // includes 2027 and slate films are searchable here too.
  const pool = libraryPool(catalog);
  const options = filterOptions(pool);
  const results = searchMovies(pool, params);

  const select = (name, label, values, suffix = '') => (
    <div>
      <label className="label" htmlFor={`f-${name}`}>{label}</label>
      <select id={`f-${name}`} name={name} defaultValue={params[name]} className="input">
        <option value="">All</option>
        {values.map((v) => <option key={v} value={v}>{v}{suffix}</option>)}
      </select>
    </div>
  );

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Library {dataMode() === 'sample' && <SampleBadge className="align-middle ml-2" />}</h1>
      <p className="opacity-70 mt-1">All released films — from the silent era to today — plus the announced 2027 slate. Search by title, cast or genre, then filter.</p>

      <form method="get" className="card p-4 mt-6 grid grid-cols-2 md:grid-cols-4 gap-3" role="search">
        <div className="col-span-2">
          <label className="label" htmlFor="f-q">Search</label>
          <input id="f-q" name="q" defaultValue={params.q} className="input" placeholder="Title, actor, director…" />
        </div>
        {select('decade', 'Decade', options.decades, 's')}
        {select('year', 'Year', options.years)}
        {select('genre', 'Genre', options.genres)}
        {select('language', 'Language', options.languages)}
        {select('country', 'Country', options.countries)}
        <div>
          <label className="label" htmlFor="f-minRating">Min rating</label>
          <select id="f-minRating" name="minRating" defaultValue={params.minRating} className="input">
            <option value="">Any</option>
            {[6, 7, 7.5, 8, 8.5].map((r) => <option key={r} value={r}>★ {r}+</option>)}
          </select>
        </div>
        <div className="col-span-2 md:col-span-4 flex gap-3">
          <button type="submit" className="btn-primary">Apply filters</button>
          <a href="/library" className="btn-ghost">Reset</a>
        </div>
      </form>

      <p className="mt-6 text-sm opacity-70" role="status">{`${results.length} film${results.length === 1 ? '' : 's'} found`}</p>
      {results.length === 0 ? (
        <div className="mt-4"><EmptyState title="No films match" body="Try a different search term or clear some filters." /></div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-5">
          {results.map((m) => <MovieCard key={m.id} movie={m} />)}
        </div>
      )}
    </div>
  );
}
