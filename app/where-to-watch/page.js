import { getCatalog, dataMode } from '@/lib/catalog';
import WhereWatch from '@/components/where-watch';
import { Attribution } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Where to Watch — Movie Discovery' };

export default async function WhereToWatchPage() {
  const movies = await getCatalog();
  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">Where to watch</h1>
      <p className="opacity-70 mt-1">Stream, rent or buy — or catch it in theatres. Default country: India.</p>
      <div className="mt-6">
        <WhereWatch movies={movies} sampleMode={dataMode() === 'sample'} />
      </div>
      <div className="mt-8"><Attribution /></div>
    </div>
  );
}
