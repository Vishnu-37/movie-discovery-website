import Link from 'next/link';
import { getCatalog, dataMode } from '@/lib/catalog';
import { groupMoviesByLanguage } from '@/lib/languages';
import { MovieCard, SampleBadge, EmptyState } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Films by language — Movie Discovery' };

export default async function LanguagesPage() {
  const movies = await getCatalog();
  const sections = groupMoviesByLanguage(movies);
  const sample = dataMode() === 'sample';

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">
        Films by language {sample && <SampleBadge className="align-middle ml-2" />}
      </h1>
      <p className="opacity-70 mt-1">
        Separate lists for Tamil, Telugu, Hindi, Malayalam, Kannada, English
        and more{sample ? ' from the labelled sample catalogue' : ' from TMDB'}.
        Jump to a language, or view the full filtered library list.
      </p>

      {sections.length > 0 && (
        <nav aria-label="Languages" className="mt-5 flex flex-wrap gap-2">
          {sections.map((s) => (
            <a
              key={s.language}
              href={`#language-${s.language.toLowerCase()}`}
              className="chip !py-1.5 !px-3 text-xs font-semibold hover:border-amber"
            >
              {`${s.language} · ${s.count}`}
            </a>
          ))}
        </nav>
      )}

      {sections.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No films yet" body="Language lists appear once the catalogue loads." />
        </div>
      ) : sections.map((section) => (
        <section
          key={section.language}
          id={`language-${section.language.toLowerCase()}`}
          className="mt-10 scroll-mt-24"
          aria-label={`${section.language} films`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl">
              {section.language}
              {section.native !== section.language && (
                <span className="text-lg opacity-60 ml-2">{section.native}</span>
              )}
              <span className="text-sm font-sans opacity-60 ml-3">
                {`${section.count} film${section.count === 1 ? '' : 's'}`}
              </span>
            </h2>
            <Link
              href={`/library?language=${encodeURIComponent(section.language)}`}
              className="text-sm font-semibold text-amber hover:underline"
            >
              View all {section.language} films
            </Link>
          </div>
          <div className="mt-4 flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {section.films.slice(0, 12).map((m) => <MovieCard key={m.id} movie={m} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
