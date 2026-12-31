import { cookies } from 'next/headers';
import { loadState, store } from '@/lib/store';
import { peoplePayload } from '@/lib/profiles';
import { PeopleDirectory } from '@/components/people';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'People — Movie Discovery',
  description: 'Follow other film lovers on Movie Discovery, see what they review and rate, and build your circle.',
  alternates: { canonical: 'https://movie-discovery-website-production.up.railway.app/people' },
};

export default async function PeoplePage({ searchParams }) {
  await loadState();
  const token = cookies().get('mdw_session')?.value;
  const viewerId = token ? store.sessions[token] : null;
  const viewer = store.users.find((u) => u.id === viewerId) || null;
  const q = searchParams.q || '';
  const { people, signedIn, suggestions } = peoplePayload(viewer, q);

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">People</h1>
      <p className="opacity-70 mt-1">
        Follow other film lovers, see what they review, and build your circle.
      </p>
      <PeopleDirectory initialPeople={people} initialSignedIn={signedIn} initialQuery={q} initialSuggestions={suggestions} />
    </div>
  );
}
