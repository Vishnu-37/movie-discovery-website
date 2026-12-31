import { TonightPicker } from '@/components/tonight';
import { SampleBadge } from '@/components/ui';
import { dataMode } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'What should I watch tonight? — Movie Discovery' };

export default function TonightPage() {
  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">
        🍿 What should I watch tonight? {dataMode() === 'sample' && <SampleBadge className="align-middle ml-2" />}
      </h1>
      <p className="opacity-70 mt-1">
        Tell us your mood, language, time and platform — we’ll suggest 3 films
        {dataMode() === 'sample' ? ' from the labelled sample catalogue' : ' from TMDB'}, with reasons.
      </p>
      <div className="mt-6"><TonightPicker /></div>
    </div>
  );
}
