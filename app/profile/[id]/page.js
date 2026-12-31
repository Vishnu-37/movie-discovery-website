import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { loadState, store } from '@/lib/store';
import { getCatalog } from '@/lib/catalog';
import { profilePayload } from '@/lib/profiles';
import { ProfileHeader, PersonRow, ProfileReview } from '@/components/people';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  await loadState();
  const user = store.users.find((u) => u.id === params.id);
  return { title: user ? `${user.name} — Movie Discovery` : 'Profile not found' };
}

export default async function ProfilePage({ params }) {
  await loadState();
  const user = store.users.find((u) => u.id === params.id);
  if (!user) notFound();
  const token = cookies().get('mdw_session')?.value;
  const viewerId = token ? store.sessions[token] : null;
  const viewer = store.users.find((u) => u.id === viewerId) || null;
  const catalog = await getCatalog().catch(() => []);
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const { profile, followers, following, reviews, signedIn } =
    profilePayload(user, viewer, byId);

  return (
    <div className="pt-8">
      <p className="text-sm mb-4">
        <Link href="/people" className="font-semibold text-amber hover:underline">← People</Link>
      </p>
      <ProfileHeader profile={profile} signedIn={signedIn} />
      {profile.isSelf && (
        <p className="text-sm opacity-70 mt-3">
          This is your public profile — other members see your reviews and
          counts (your watchlist contents and email stay private).{' '}
          <Link href="/watchlist" className="font-semibold text-amber hover:underline">Open My List</Link>
        </p>
      )}

      <div className="grid md:grid-cols-2 gap-8 mt-10">
        <section aria-label="Followers">
          <h2 className="font-display text-2xl">Followers ({followers.length})</h2>
          {followers.length === 0 ? (
            <p className="text-sm opacity-60 mt-3">No followers yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {followers.map((person) => (
                <PersonRow key={person.id} person={person} signedIn={signedIn} />
              ))}
            </ul>
          )}
        </section>
        <section aria-label="Following">
          <h2 className="font-display text-2xl">Following ({following.length})</h2>
          {following.length === 0 ? (
            <p className="text-sm opacity-60 mt-3">
              Not following anyone yet.{' '}
              <Link href="/people" className="font-semibold text-amber hover:underline">Discover people</Link>
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {following.map((person) => (
                <PersonRow key={person.id} person={person} signedIn={signedIn} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-10" aria-label={`Reviews by ${profile.name}`}>
        <h2 className="font-display text-2xl">Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="text-sm opacity-60 mt-3">No reviews yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {reviews.map((review) => (
              <ProfileReview key={review.id} review={review} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
