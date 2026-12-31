import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { loadState, store } from '@/lib/store';
import { getCatalog } from '@/lib/catalog';
import { profilePayload } from '@/lib/profiles';
import {
  ProfileHeader, ProfileTabs, EditProfile, CompletenessCard, SuggestedPeople,
} from '@/components/people';

export const dynamic = 'force-dynamic';

const SITE = 'https://movie-discovery-website-production.up.railway.app';

export async function generateMetadata({ params }) {
  await loadState();
  const user = store.users.find((u) => u.id === params.id);
  if (!user) return { title: 'Profile not found — Movie Discovery' };
  const favs = [...(user.favouriteLanguages || []), ...(user.favouriteGenres || [])].join(', ');
  const description = user.bio
    || `${user.name} on Movie Discovery${favs ? ` — loves ${favs} films` : ''}. See their reviews, ratings and followers.`;
  const url = `${SITE}/profile/${user.id}`;
  return {
    title: `${user.name} — Movie Discovery`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${user.name} — Movie Discovery`,
      description,
      url,
      type: 'profile',
      ...(user.picture ? { images: [{ url: user.picture }] } : {}),
    },
    twitter: { card: 'summary', title: `${user.name} — Movie Discovery`, description },
  };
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
  const payload = profilePayload(user, viewer, byId);
  const { profile, signedIn } = payload;

  return (
    <div className="pt-8">
      <p className="text-sm mb-4">
        <Link href="/people" className="font-semibold text-amber hover:underline">← People</Link>
      </p>
      {/* Header/stats server-rendered for fast first paint + SEO */}
      <ProfileHeader profile={profile} signedIn={signedIn} />
      {profile.isSelf && (
        <>
          <p className="text-sm opacity-70 mt-3">
            This is your public profile — other members see your bio, reviews
            and counts (your watchlist contents and email stay private).{' '}
            <Link href="/watchlist" className="font-semibold text-amber hover:underline">Open My List</Link>
          </p>
          <CompletenessCard completeness={payload.completeness} />
          <EditProfile profile={profile} />
        </>
      )}
      <ProfileTabs profile={profile} signedIn={signedIn} initial={payload} />
      {profile.isSelf && (
        <SuggestedPeople suggestions={payload.suggestions} signedIn={signedIn} />
      )}
    </div>
  );
}
