import { getCatalog, dataMode, searchCatalog } from '@/lib/catalog';
import { filterOptions } from '@/lib/search';
import { libraryPool } from '@/lib/languages';
import { MovieCard, EmptyState, SampleBadge } from '@/components/ui';
import { SearchInput } from '@/components/search-input';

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
  const catalog = await getCatalog();
  // Released films plus the announced 2027 slate, so the year filter
  // includes 2027 and slate films are searchable here too. A text search
  // matches titles and actor names: live mode also queries TMDB title
  // search and the matched actor's movie credits (catalogue items carry
  // no cast), merged/deduped with filters applied to both.
  const { results, actor, actorMovies, otherMovies, pool } =
    await searchCatalog(libraryPool(catalog), params, { libraryOnly: true });
  const options = filterOptions(pool);

  const select = (name, label, values, suffix = '') => (
    <div>
      <label className="label" htmlFor={`f-${name}`}>{label}</label>
      <select id={`f-${name}`} name={name} defaultValue={params[name]} className="input">
        <option value="">All</option>
        {values.map((v) => <option key={v} value={v}>{v}{suffix}</option>)}
      </select>
    </div>
  );

  const grid = (movies) => (
    <div className="movies mt-4">
      {movies.map((m) => <MovieCard key={m.id} movie={m} />)}
    </div>
  );

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Library {dataMode() === 'sample' && <SampleBadge className="align-middle ml-2" />}</h1>
      <p className="opacity-70 mt-1">All released films — from the silent era to today — plus the announced 2027 slate. Search by title, actor or genre, then filter.</p>

      <form method="get" className="card p-4 mt-6 grid grid-cols-2 md:grid-cols-4 gap-3" role="search">
        <div className="col-span-2">
          <label className="label" htmlFor="f-q">Search</label>
          <SearchInput id="f-q" name="q" defaultValue={params.q} placeholder="Title, actor, director…" />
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

      <p className="mt-6 text-sm opacity-70" role="status">
        {`${results.length} film${results.length === 1 ? '' : 's'} found`}
        {actor && ` · including ${actorMovies.length} with ${actor.name}`}
      </p>
      {results.length === 0 ? (
        <div className="mt-4"><EmptyState title="No films match" body="Try a different title or actor name, or clear some filters." /></div>
      ) : actor ? (
        <>
          <section aria-label={`Movies with ${actor.name}`} className="mt-2">
            <h2 className="font-display text-2xl mt-4">Movies with {actor.name}</h2>
            {grid(actorMovies)}
          </section>
          {otherMovies.length > 0 && (
            <section aria-label="More results" className="mt-10">
              <h2 className="font-display text-2xl">More results for “{params.q}”</h2>
              {grid(otherMovies)}
            </section>
          )}
        </>
      ) : grid(results)}
    </div>
  );
}
