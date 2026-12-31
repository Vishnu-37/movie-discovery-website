import { cookies } from 'next/headers';
import { loadState, store } from '@/lib/store';
import { peoplePayload } from '@/lib/profiles';
import { PeopleDirectory } from '@/components/people';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'People — Movie Discovery' };

export default async function PeoplePage({ searchParams }) {
  await loadState();
  const token = cookies().get('mdw_session')?.value;
  const viewerId = token ? store.sessions[token] : null;
  const viewer = store.users.find((u) => u.id === viewerId) || null;
  const q = searchParams.q || '';
  const { people, signedIn } = peoplePayload(viewer, q);

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl">People</h1>
      <p className="opacity-70 mt-1">
        Follow other film lovers, see what they review, and build your circle.
      </p>
      <PeopleDirectory initialPeople={people} initialSignedIn={signedIn} initialQuery={q} />
    </div>
  );
}
