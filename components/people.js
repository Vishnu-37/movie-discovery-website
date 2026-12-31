'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AUTH_CHANGED_EVENT } from './auth';

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function Avatar({ profile, size = 'h-10 w-10 text-base' }) {
  if (profile?.picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profile.picture}
        alt=""
        className={`${size} shrink-0 rounded-full object-cover`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      className={`${size} flex shrink-0 items-center justify-center rounded-full bg-amber/20 text-amber font-bold`}
      aria-hidden="true"
    >
      {profile?.name?.trim()?.[0]?.toUpperCase() || '?'}
    </span>
  );
}

/**
 * Follow / Unfollow toggle. Signed-out visitors get a sign-in prompt that
 * returns to this profile; your own profile shows "This is you".
 * onToggle(updatedProfile) lets parents refresh follower counts.
 */
export function FollowButton({ profile, signedIn, onToggle }) {
  const [following, setFollowing] = useState(Boolean(profile.isFollowing));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setFollowing(Boolean(profile.isFollowing)); }, [profile.isFollowing, profile.id]);

  if (profile.isSelf) {
    return <span className="chip !border-amber text-amber font-semibold">This is you</span>;
  }
  if (!signedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/profile/${profile.id}`)}`}
        className="btn-primary !px-4 !py-2 text-sm"
        aria-label={`Sign in to follow ${profile.name}`}
      >
        Sign in to follow
      </Link>
    );
  }

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api(`/api/users/${encodeURIComponent(profile.id)}/follow`, {
        method: following ? 'DELETE' : 'POST',
      });
      setFollowing(Boolean(data.profile.isFollowing));
      if (onToggle) onToggle(data.profile);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={following}
        aria-label={`${following ? 'Unfollow' : 'Follow'} ${profile.name}`}
        className={`${following ? 'btn-ghost' : 'btn-primary'} !px-4 !py-2 text-sm disabled:opacity-60`}
      >
        {busy ? '…' : following ? '✓ Following' : '+ Follow'}
      </button>
      {error && <span className="text-xs text-red-500" role="alert">{error}</span>}
    </span>
  );
}

function Stat({ value, label }) {
  return (
    <span className="text-center">
      <span className="block font-display text-xl leading-none">{value}</span>
      <span className="text-xs opacity-60">{label}</span>
    </span>
  );
}

/** Profile header with live follower count + follow button. */
export function ProfileHeader({ profile: initial, signedIn }) {
  const [profile, setProfile] = useState(initial);
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : null;
  return (
    <div className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-5">
        <Avatar profile={profile} size="h-20 w-20 text-3xl" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl flex flex-wrap items-center gap-2">
            {profile.name}
            {profile.isAdmin && (
              <span className="chip !border-amber text-amber font-semibold">Admin</span>
            )}
          </h1>
          <p className="text-sm opacity-70 mt-1">
            {memberSince ? `Member since ${memberSince}` : 'Movie Discovery member'}
          </p>
          <div className="flex flex-wrap gap-6 mt-4">
            <Stat value={profile.followersCount} label="Followers" />
            <Stat value={profile.followingCount} label="Following" />
            <Stat value={profile.reviewsCount} label="Reviews" />
            <Stat value={profile.watchlistCount} label="In watchlist" />
            <Stat value={profile.ratingsCount} label="Ratings" />
          </div>
        </div>
        <FollowButton profile={profile} signedIn={signedIn} onToggle={setProfile} />
      </div>
    </div>
  );
}

export function PersonRow({ person, signedIn }) {
  const [profile, setProfile] = useState(person);
  return (
    <li className="card p-4 flex items-center gap-3">
      <Avatar profile={profile} />
      <div className="min-w-0 flex-1">
        <Link href={`/profile/${profile.id}`} className="font-semibold hover:text-amber hover:underline">
          {profile.name}
        </Link>
        {profile.isAdmin && (
          <span className="chip ml-2 !border-amber text-amber">Admin</span>
        )}
        <p className="text-xs opacity-60 mt-0.5">
          {profile.followersCount} follower{profile.followersCount === 1 ? '' : 's'}
          {' · '}{profile.reviewsCount} review{profile.reviewsCount === 1 ? '' : 's'}
        </p>
      </div>
      <FollowButton profile={profile} signedIn={signedIn} onToggle={setProfile} />
    </li>
  );
}

/** /people directory with live name search. */
export function PeopleDirectory({ initialPeople, initialSignedIn, initialQuery = '' }) {
  const [people, setPeople] = useState(initialPeople);
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (q) => {
    setLoading(true);
    try {
      const data = await api(`/api/people?q=${encodeURIComponent(q)}`);
      setPeople(data.people);
      setSignedIn(data.signedIn);
    } catch { /* keep current list */ } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => load(query), 300);
    return () => clearTimeout(id);
  }, [query, load]);

  useEffect(() => {
    const onAuth = () => load(query);
    window.addEventListener(AUTH_CHANGED_EVENT, onAuth);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuth);
  }, [load, query]);

  return (
    <div>
      <div className="mt-6 max-w-md">
        <label className="label" htmlFor="people-search">Search people by name</label>
        <input
          id="people-search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name…"
          autoComplete="off"
        />
      </div>
      <p className="mt-4 text-sm opacity-70" role="status">
        {loading ? 'Searching…' : `${people.length} ${people.length === 1 ? 'person' : 'people'}`}
      </p>
      {people.length === 0 ? (
        <p className="card p-6 mt-3 text-sm opacity-70">
          No profiles match{query ? ` “${query}”` : ''} yet. Invite friends to join and review films!
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {people.map((person) => (
            <PersonRow key={person.id} person={person} signedIn={signedIn} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** One review on a profile, spoiler blur respected. */
export function ProfileReview({ review }) {
  const isSpoiler = (review.captions || []).some(
    (c) => c.trim().toLowerCase() === 'spoiler ahead'
  );
  const [revealed, setRevealed] = useState(false);
  const hidden = isSpoiler && !revealed;
  return (
    <article className="card p-5">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Link href={`/movie/${review.movieId}`} className="font-display text-lg hover:text-amber hover:underline">
          {review.movieTitle}
        </Link>
        {review.movieYear && <span className="text-xs opacity-60">{review.movieYear}</span>}
        <span className="text-amber" role="img" aria-label={`${review.rating} out of 5 stars`}>
          {'★'.repeat(review.rating)}<span className="opacity-30">{'★'.repeat(5 - review.rating)}</span>
        </span>
        <time className="text-xs opacity-60" dateTime={review.createdAt}>
          {new Date(review.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric',
          })}
        </time>
      </p>
      {(review.captions || []).length > 0 && (
        <p className="flex flex-wrap gap-1.5 mt-2">
          {review.captions.map((c) => (
            <span
              key={c}
              className={`chip ${c.trim().toLowerCase() === 'spoiler ahead' ? '!border-red-400 text-red-500 font-semibold' : ''}`}
            >
              {c}
            </span>
          ))}
        </p>
      )}
      <div className="relative mt-3">
        <p
          className={`whitespace-pre-wrap leading-relaxed text-[15px] ${hidden ? 'blur-md select-none' : ''}`}
          aria-hidden={hidden}
        >
          {review.text}
        </p>
        {hidden && (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/20 dark:bg-black/40 font-semibold text-sm"
            aria-label="Spoiler ahead — tap to reveal this review"
          >
            ⚠ Spoiler ahead — tap to reveal
          </button>
        )}
      </div>
    </article>
  );
}
