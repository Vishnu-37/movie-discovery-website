import './globals.css';
import Link from 'next/link';
import { Karla, Limelight } from 'next/font/google';

const karla = Karla({ subsets: ['latin'], variable: '--font-karla', display: 'swap' });
const limelight = Limelight({ subsets: ['latin'], weight: '400', variable: '--font-limelight', display: 'swap' });
import { ThemeToggle, LiveUpdates } from '@/components/client';
import { AccountMenu } from '@/components/auth';
import { Attribution, SampleBadge } from '@/components/ui';
import { dataMode, catalogUpdatedAt } from '@/lib/catalog';
import { loadState, store } from '@/lib/store';

export const metadata = {
  title: 'Movie Discovery — from early cinema to upcoming releases',
  description: 'Discover films from the start of cinema to upcoming releases: trending, theatres, OTT, library, where to watch in India, watchlists and alerts.',
};

const NAV = [
  ['/', 'Home'],
  ['/upcoming', 'Upcoming'],
  ['/upcoming#slate-2027', '2027 Slate'],
  ['/library', 'Library'],
  ['/languages', 'Languages'],
  ['/eras', 'Eras'],
  ['/tonight', 'Tonight?'],
  ['/people', 'People'],
  ['/where-to-watch', 'Where to Watch'],
  ['/watchlist', 'My List'],
];

export default async function RootLayout({ children }) {
  const sample = dataMode() === 'sample';
  await loadState();
  // Real server timestamp for "Last updated" (catalogue build or last
  // state change, whichever is newer) — never a dash.
  const initialLastUpdated = [catalogUpdatedAt(), store.lastUpdated]
    .filter(Boolean).sort().pop() || new Date().toISOString();
  return (
    <html lang="en" className={`dark ${karla.variable} ${limelight.variable}`} suppressHydrationWarning>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-amber focus:text-[#24122E] focus:px-4 focus:py-2">
          Skip to content
        </a>
        <header className="sticky top-0 z-40 backdrop-blur bg-[#FFF6E5]/85 dark:bg-ink/85 border-b border-[#24122E]/10 dark:border-line">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/" className="font-display text-xl font-bold">
              Movie<span className="text-amber">Discovery</span>
            </Link>
            <nav aria-label="Primary" className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold order-3 w-full sm:order-none sm:w-auto">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-amber py-1">{label}</Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden lg:inline"><LiveUpdates initialLastUpdated={initialLastUpdated} /></span>
              <ThemeToggle />
              <AccountMenu />
            </div>
          </div>
          {sample && (
            <div className="bg-amber/15 border-t border-amber/30">
              <p className="max-w-6xl mx-auto px-4 py-1.5 text-xs flex items-center gap-2">
                <SampleBadge />
                <span>Showing a labelled sample catalogue. Add a TMDB API key on the server to switch to real movie data.</span>
              </p>
            </div>
          )}
        </header>
        <main id="main" className="max-w-6xl mx-auto px-4 pb-16">{children}</main>
        <footer className="border-t border-[#24122E]/10 dark:border-line">
          <div className="max-w-6xl mx-auto px-4 py-8 space-y-3">
            <Attribution />
            <p className="text-xs">
              <Link href="/privacy" className="font-semibold hover:text-amber">Privacy Policy</Link>
            </p>
            <p className="text-xs opacity-60">
              News is published only from official studio, distributor or verified sources, with link and timestamp.
              Trivia, release dates and availability are never invented — sample content is always labelled.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
