'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AUTH_CHANGED_EVENT } from './auth';
import {
  FAVOURITE_LANGUAGES, FAVOURITE_GENRES, AVATAR_STYLES, BANNER_STYLES, BIO_MAX,
} from '@/lib/profile-options';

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
        loading="lazy"
        className={`${size} shrink-0 rounded-full object-cover`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      className={`${size} flex shrink-0 items-center justify-center rounded-full text-white font-bold shadow`}
      style={{ background: AVATAR_STYLES[profile?.avatarStyle] || AVATAR_STYLES.amber }}
      aria-hidden="true"
    >
      {profile?.name?.trim()?.[0]?.toUpperCase() || '?'}
    </span>
  );
}

/**
 * Follow / Unfollow toggle. Signed-out visitors get a sign-in prompt that
 * returns to this profile; your own profile shows "This is you".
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

export function ShareProfileButton({ profile }) {
  const [msg, setMsg] = useState('');
  const share = async () => {
    const url = `${window.location.origin}/profile/${profile.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.name} on Movie Discovery`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMsg('Link copied ✓');
    } catch { /* user cancelled share sheet */ }
    setTimeout(() => setMsg(''), 2500);
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={share} className="btn-ghost !px-4 !py-2 text-sm"
        aria-label={`Share ${profile.name}'s profile`}>
        Share profile
      </button>
      {msg && <span className="text-xs text-amber font-semibold" role="status">{msg}</span>}
    </span>
  );
}

function Stat({ value, label }) {
  return (
    <span className="text-center min-w-[3.5rem]">
      <span className="block font-display text-xl leading-none">{value}</span>
      <span className="text-xs opacity-60">{label}</span>
    </span>
  );
}

function FavouriteChips({ profile }) {
  const langs = profile.favouriteLanguages || [];
  const genres = profile.favouriteGenres || [];
  if (!langs.length && !genres.length) return null;
  return (
    <p className="flex flex-wrap gap-1.5 mt-3" aria-label="Favourite languages and genres">
      {langs.map((l) => <span key={l} className="chip !border-amber/60 text-amber font-semibold">{l}</span>)}
      {genres.map((g) => <span key={g} className="chip">{g}</span>)}
    </p>
  );
}

/** Profile hero: banner, avatar, bio, favourites, stats, follow + share. */
export function ProfileHeader({ profile: initial, signedIn }) {
  const [profile, setProfile] = useState(initial);
  useEffect(() => { setProfile(initial); }, [initial]);
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : null;
  return (
    <div className="card overflow-hidden">
      <div className="h-24 sm:h-32" style={{ background: BANNER_STYLES[profile.bannerStyle] || BANNER_STYLES.cinema }}
        aria-hidden="true" />
      <div className="p-6 sm:p-8 pt-0">
        <div className="flex flex-wrap items-end gap-5 -mt-10">
          <span className="rounded-full ring-4 ring-white dark:ring-panel">
            <Avatar profile={profile} size="h-20 w-20 text-3xl" />
          </span>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="font-display text-3xl flex flex-wrap items-center gap-2">
              {profile.name}
              {profile.isAdmin && (
                <span className="chip !border-amber text-amber font-semibold">Admin</span>
              )}
            </h1>
            <p className="text-sm opacity-70 mt-1">
              {profile.location ? `📍 ${profile.location} · ` : ''}
              {memberSince ? `Member since ${memberSince}` : 'Movie Discovery member'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pb-1">
            <FollowButton profile={profile} signedIn={signedIn} onToggle={setProfile} />
            <ShareProfileButton profile={profile} />
          </div>
        </div>
        {profile.bio && <p className="mt-4 leading-relaxed text-[15px] max-w-2xl">{profile.bio}</p>}
        <FavouriteChips profile={profile} />
        <div className="flex flex-wrap gap-x-6 gap-y-3 mt-5">
          <Stat value={profile.followersCount} label="Followers" />
          <Stat value={profile.followingCount} label="Following" />
          <Stat value={profile.reviewsCount} label="Reviews" />
          <Stat value={profile.ratingsCount} label="Ratings" />
          <Stat value={profile.watchlistCount} label="In watchlist" />
          {profile.avgRatingGiven != null && (
            <Stat value={`${profile.avgRatingGiven}★`} label="Avg given" />
          )}
        </div>
      </div>
    </div>
  );
}

/** Completeness meter + checklist nudges (own profile only). */
export function CompletenessCard({ completeness }) {
  if (!completeness) return null;
  const missing = completeness.items.filter((i) => !i.done);
  return (
    <section className="card p-5 mt-4" aria-label="Profile completeness">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg">Profile {completeness.percent}% complete</h2>
        <span className="text-xs opacity-60">{completeness.done}/{completeness.total} done</span>
      </div>
      <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 mt-3 overflow-hidden"
        role="progressbar" aria-valuenow={completeness.percent} aria-valuemin="0" aria-valuemax="100">
        <div className="h-full rounded-full bg-amber transition-all" style={{ width: `${completeness.percent}%` }} />
      </div>
      {missing.length === 0 ? (
        <p className="text-sm mt-3">🎉 Your profile is complete — looking great!</p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-sm">
          {missing.map((item) => (
            <li key={item.key}>
              <Link href={item.href} className="text-amber font-semibold hover:underline">
                ○ {item.label} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ChipPicker({ label, options, value, onChange, max = 6 }) {
  const toggle = (opt) => {
    if (value.includes(opt)) onChange(value.filter((v) => v !== opt));
    else if (value.length < max) onChange([...value, opt]);
  };
  return (
    <fieldset>
      <legend className="label">{label} (up to {max})</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = value.includes(opt);
          return (
            <button key={opt} type="button" onClick={() => toggle(opt)} aria-pressed={active}
              className={`chip !px-3 !py-1.5 text-sm ${active ? '!border-amber !bg-amber text-[#24122E] font-semibold' : 'hover:border-amber'}`}>
              {opt}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Edit-your-profile form (own profile only; server re-validates). */
export function EditProfile({ profile }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: profile.name || '',
    bio: profile.bio || '',
    location: profile.location || '',
    favouriteLanguages: profile.favouriteLanguages || [],
    favouriteGenres: profile.favouriteGenres || [],
    avatarStyle: profile.avatarStyle || 'amber',
    bannerStyle: profile.bannerStyle || 'cinema',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setSaved(false);
    try {
      await api('/api/users/me', { method: 'PATCH', body: JSON.stringify(form) });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button type="button" id="edit-profile" onClick={() => setOpen(true)}
        className="btn-primary !px-4 !py-2 text-sm mt-4">
        ✎ Edit profile
      </button>
    );
  }
  return (
    <form id="edit-profile" onSubmit={save} className="card p-5 sm:p-6 mt-4 space-y-4"
      aria-label="Edit your profile">
      <h2 className="font-display text-xl">Edit profile</h2>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="profile-name">Display name</label>
          <input id="profile-name" className="input" value={form.name} onChange={set('name')}
            maxLength={60} required autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="profile-location">City / location (optional)</label>
          <input id="profile-location" className="input" value={form.location} onChange={set('location')}
            maxLength={60} placeholder="e.g. Chennai" autoComplete="address-level2" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="profile-bio">
          Bio <span className="normal-case font-normal">({form.bio.length}/{BIO_MAX})</span>
        </label>
        <textarea id="profile-bio" className="input" rows={3} value={form.bio} onChange={set('bio')}
          maxLength={BIO_MAX} placeholder="Tell other film lovers what you love watching…" />
      </div>
      <ChipPicker label="Favourite languages" options={FAVOURITE_LANGUAGES}
        value={form.favouriteLanguages}
        onChange={(v) => setForm((f) => ({ ...f, favouriteLanguages: v }))} />
      <ChipPicker label="Favourite genres" options={FAVOURITE_GENRES}
        value={form.favouriteGenres}
        onChange={(v) => setForm((f) => ({ ...f, favouriteGenres: v }))} />
      <div className="grid sm:grid-cols-2 gap-4">
        <fieldset>
          <legend className="label">Avatar colour</legend>
          <div className="flex gap-2">
            {Object.entries(AVATAR_STYLES).map(([key, bg]) => (
              <button key={key} type="button" aria-label={`Avatar style ${key}`}
                aria-pressed={form.avatarStyle === key}
                onClick={() => setForm((f) => ({ ...f, avatarStyle: key }))}
                className={`h-9 w-9 rounded-full ${form.avatarStyle === key ? 'ring-2 ring-amber ring-offset-2 dark:ring-offset-panel' : ''}`}
                style={{ background: bg }} />
            ))}
          </div>
          {profile.picture && <p className="text-xs opacity-60 mt-2">Your Google photo is shown; colour applies if it is unavailable.</p>}
        </fieldset>
        <fieldset>
          <legend className="label">Banner style</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(BANNER_STYLES).map(([key, bg]) => (
              <button key={key} type="button" aria-label={`Banner style ${key}`}
                aria-pressed={form.bannerStyle === key}
                onClick={() => setForm((f) => ({ ...f, bannerStyle: key }))}
                className={`h-9 w-16 rounded-lg ${form.bannerStyle === key ? 'ring-2 ring-amber ring-offset-2 dark:ring-offset-panel' : ''}`}
                style={{ background: bg }} />
            ))}
          </div>
        </fieldset>
      </div>
      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      {saved && <p className="text-sm text-amber font-semibold" role="status">Profile saved ✓</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary !px-5 !py-2 text-sm disabled:opacity-60">
          {busy ? 'Saving…' : 'Save profile'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost !px-4 !py-2 text-sm">
          Close
        </button>
      </div>
    </form>
  );
}

export function PersonRow({ person, signedIn }) {
  const [profile, setProfile] = useState(person);
  useEffect(() => { setProfile(person); }, [person]);
  return (
    <li className="card p-4 flex items-start gap-3">
      <Avatar profile={profile} />
      <div className="min-w-0 flex-1">
        <Link href={`/profile/${profile.id}`} prefetch className="font-semibold hover:text-amber hover:underline">
          {profile.name}
        </Link>
        {profile.isAdmin && (
          <span className="chip ml-2 !border-amber text-amber">Admin</span>
        )}
        {profile.bio && <p className="text-sm opacity-75 mt-0.5 line-clamp-2">{profile.bio}</p>}
        <p className="text-xs opacity-60 mt-0.5">
          {profile.location ? `📍 ${profile.location} · ` : ''}
          {profile.followersCount} follower{profile.followersCount === 1 ? '' : 's'}
          {' · '}{profile.reviewsCount} review{profile.reviewsCount === 1 ? '' : 's'}
        </p>
        {(profile.favouriteLanguages || []).length > 0 && (
          <p className="flex flex-wrap gap-1 mt-1.5">
            {profile.favouriteLanguages.slice(0, 4).map((l) => (
              <span key={l} className="chip !border-amber/50 text-amber">{l}</span>
            ))}
          </p>
        )}
        {profile.suggestionReason && (
          <p className="text-xs text-amber mt-1">{profile.suggestionReason}</p>
        )}
      </div>
      <FollowButton profile={profile} signedIn={signedIn} onToggle={setProfile} />
    </li>
  );
}

export function SuggestedPeople({ suggestions, signedIn, title = 'Suggested people to follow' }) {
  if (!suggestions?.length) return null;
  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="font-display text-2xl">{title}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {suggestions.map((person) => (
          <PersonRow key={person.id} person={person} signedIn={signedIn} />
        ))}
      </ul>
    </section>
  );
}

/** /people directory with live search, suggestions and load-more. */
export function PeopleDirectory({ initialPeople, initialSignedIn, initialQuery = '', initialSuggestions = [] }) {
  const [people, setPeople] = useState(initialPeople);
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(initialPeople.length);
  const [hasMore, setHasMore] = useState(false);

  const load = useCallback(async (q, offset = 0) => {
    setLoading(true);
    try {
      const data = await api(`/api/people?q=${encodeURIComponent(q)}&offset=${offset}`);
      setPeople((prev) => (offset ? [...prev, ...data.people] : data.people));
      setTotal(data.count);
      setHasMore(Boolean(data.pagination?.hasMore));
      if (!offset) setSuggestions(data.suggestions || []);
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
          placeholder="Search by name, city or bio…"
          autoComplete="off"
        />
      </div>
      {!query && <SuggestedPeople suggestions={suggestions} signedIn={signedIn} />}
      <p className="mt-6 text-sm opacity-70" role="status">
        {loading && people.length === 0 ? 'Searching…' : `${total} ${total === 1 ? 'person' : 'people'}`}
      </p>
      {loading && people.length === 0 ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="card p-4 h-24 animate-pulse opacity-50" />)}
        </div>
      ) : people.length === 0 ? (
        <p className="card p-6 mt-3 text-sm opacity-70">
          No profiles match{query ? ` “${query}”` : ''} yet. Invite friends to join and review films!
        </p>
      ) : (
        <>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {people.map((person) => (
              <PersonRow key={person.id} person={person} signedIn={signedIn} />
            ))}
          </ul>
          {hasMore && (
            <button type="button" disabled={loading}
              onClick={() => load(query, people.length)}
              className="btn-ghost !px-4 !py-2 text-sm mt-4 disabled:opacity-60">
              {loading ? 'Loading…' : 'Load more people'}
            </button>
          )}
        </>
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

function RatedFilm({ rating }) {
  return (
    <li className="movie-card w-28 shrink-0">
      <Link href={`/movie/${rating.movieId}`} className="block group"
        aria-label={`${rating.movieTitle}, rated ${rating.stars} of 5`}>
        {rating.posterUrl ? (
          <span className="relative block aspect-[2/3] overflow-hidden rounded-lg">
            <Image src={rating.posterUrl} alt={`${rating.movieTitle} poster`} fill
              sizes="112px" loading="lazy" className="object-cover" />
          </span>
        ) : (
          <span className="poster-art flex aspect-[2/3] flex-col justify-between rounded-lg p-2.5 text-white"
            style={{ '--hue': rating.hue ?? 36 }}>
            <span className="text-[10px] uppercase tracking-[0.2em] opacity-80">{rating.language}</span>
            <span className="font-display text-sm leading-tight">{rating.movieTitle}</span>
          </span>
        )}
        <span className="block px-2.5 pt-2 text-sm font-semibold leading-tight group-hover:text-amber">
          {rating.movieTitle}
        </span>
        <span className="block px-2.5 pb-2.5 text-amber text-sm" aria-hidden="true">
          {'★'.repeat(rating.stars)}<span className="opacity-30">{'★'.repeat(5 - rating.stars)}</span>
        </span>
      </Link>
    </li>
  );
}

const TABS = [
  ['reviews', 'Reviews'], ['ratings', 'Ratings'], ['followers', 'Followers'],
  ['following', 'Following'], ['activity', 'Activity'], ['about', 'About'],
];

/**
 * Profile tabs. All panels server-render (SEO / no-JS), inactive ones are
 * hidden client-side; "Load more" fetches the next paginated page.
 */
export function ProfileTabs({ profile, signedIn, initial }) {
  const [tab, setTab] = useState('reviews');
  const [data, setData] = useState(initial);
  const [loadingMore, setLoadingMore] = useState(false);
  const counts = {
    reviews: data.pagination.reviews.total,
    ratings: data.pagination.ratings.total,
    followers: data.pagination.followers.total,
    following: data.pagination.following.total,
  };
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const offset = data.pagination.offset + data.pagination.limit;
      const next = await api(`/api/users/${encodeURIComponent(profile.id)}?limit=${data.pagination.limit}&offset=${offset}`);
      setData((prev) => ({
        ...next,
        reviews: [...prev.reviews, ...next.reviews],
        ratings: [...prev.ratings, ...next.ratings],
        followers: [...prev.followers, ...next.followers],
        following: [...prev.following, ...next.following],
      }));
    } catch { /* keep current page */ } finally {
      setLoadingMore(false);
    }
  };
  const anyMore = Object.values(data.pagination).some(
    (v) => v && typeof v === 'object' && v.hasMore);
  const empty = (text, href, cta) => (
    <p className="card p-6 text-sm opacity-80">
      {text}{' '}
      {href && <Link href={href} className="font-semibold text-amber hover:underline">{cta}</Link>}
    </p>
  );
  const panel = (key, children) => (
    <div role="tabpanel" aria-label={key} hidden={tab !== key} className="mt-4">
      {children}
    </div>
  );

  return (
    <div className="mt-8">
      {data.topRated.length > 0 && (
        <section aria-label={`Top-rated films by ${profile.name}`} className="mb-8">
          <h2 className="font-display text-2xl">Top-rated by {profile.name}</h2>
          <ul className="mt-3 flex gap-6 overflow-x-auto px-1 py-3 no-scrollbar">
            {data.topRated.map((r) => <RatedFilm key={r.movieId} rating={r} />)}
          </ul>
        </section>
      )}
      <div role="tablist" aria-label="Profile sections"
        className="flex flex-wrap gap-2 border-b border-black/10 dark:border-line pb-3">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`chip !px-3.5 !py-1.5 text-sm ${tab === key ? '!border-amber !bg-amber text-[#24122E] font-semibold' : 'hover:border-amber'}`}>
            {label}{counts[key] != null ? ` (${counts[key]})` : ''}
          </button>
        ))}
      </div>

      {panel('reviews', data.reviews.length === 0
        ? empty(profile.isSelf ? 'You have not reviewed a film yet.' : 'No reviews yet.',
          profile.isSelf ? '/library' : null, 'Find a film to review →')
        : (
          <div className="space-y-4">
            {data.reviews.map((review) => <ProfileReview key={review.id} review={review} />)}
          </div>
        ))}
      {panel('ratings', data.ratings.length === 0
        ? empty('No films rated yet.', profile.isSelf ? '/library' : null, 'Rate a film →')
        : (
          <ul className="movies">
            {data.ratings.map((r) => <RatedFilm key={r.movieId} rating={r} />)}
          </ul>
        ))}
      {panel('followers', data.followers.length === 0
        ? empty('No followers yet — share this profile to grow the circle.')
        : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.followers.map((person) => (
              <PersonRow key={person.id} person={person} signedIn={signedIn} />
            ))}
          </ul>
        ))}
      {panel('following', data.following.length === 0
        ? empty('Not following anyone yet.', '/people', 'Discover people →')
        : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.following.map((person) => (
              <PersonRow key={person.id} person={person} signedIn={signedIn} />
            ))}
          </ul>
        ))}
      {panel('activity', data.activity.length === 0
        ? empty('No recent activity yet.')
        : (
          <ul className="card divide-y divide-black/5 dark:divide-line">
            {data.activity.map((a, i) => (
              <li key={`${a.type}-${a.at}-${i}`} className="flex flex-wrap items-baseline gap-x-3 px-5 py-3 text-sm">
                <span aria-hidden="true">{a.type === 'review' ? '✍️' : a.type === 'rating' ? '★' : '👥'}</span>
                {a.movieId ? (
                  <Link href={`/movie/${a.movieId}`} className="font-semibold hover:text-amber hover:underline">{a.label}</Link>
                ) : a.profileId ? (
                  <Link href={`/profile/${a.profileId}`} className="font-semibold hover:text-amber hover:underline">{a.label}</Link>
                ) : <span>{a.label}</span>}
                <time className="text-xs opacity-60" dateTime={a.at}>
                  {new Date(a.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </time>
              </li>
            ))}
          </ul>
        ))}
      {panel('about', (
        <div className="card p-6 space-y-3 text-[15px]">
          {profile.bio
            ? <p className="leading-relaxed">{profile.bio}</p>
            : <p className="opacity-70">No bio yet{profile.isSelf ? ' — add one from Edit profile.' : '.'}</p>}
          {profile.location && <p>📍 {profile.location}</p>}
          <FavouriteChips profile={profile} />
          <p className="text-sm opacity-70">
            {profile.createdAt
              ? `Member since ${new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`
              : 'Movie Discovery member'}
            {' · '}{profile.watchlistCount} film{profile.watchlistCount === 1 ? '' : 's'} in watchlist (contents private)
          </p>
        </div>
      ))}

      {anyMore && ['reviews', 'ratings', 'followers', 'following'].includes(tab) && (
        <button type="button" disabled={loadingMore} onClick={loadMore}
          className="btn-ghost !px-4 !py-2 text-sm mt-4 disabled:opacity-60">
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
