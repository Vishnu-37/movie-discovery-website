// Server-side public profile payloads. Privacy rule: never expose email,
// passwordHash or googleId — only public profile fields.
// Performance: follower/review counts are computed in ONE pass over the
// follows/reviews maps (not per-user scans), list payloads are trimmed,
// and reviews/followers/following/ratings are paginated.
import {
  store, publicProfile, followersOf, followingOf, userReviews, profileCompleteness,
} from './store';

export const PAGE_DEFAULT = 20;
export const PAGE_MAX = 50;
export function pageParams(searchParams) {
  const limit = Math.min(PAGE_MAX, Math.max(1,
    parseInt(searchParams?.get?.('limit') ?? searchParams?.limit, 10) || PAGE_DEFAULT));
  const offset = Math.max(0,
    parseInt(searchParams?.get?.('offset') ?? searchParams?.offset, 10) || 0);
  return { limit, offset };
}
const page = (items, { limit, offset }) => ({
  items: items.slice(offset, offset + limit),
  total: items.length,
  limit,
  offset,
  hasMore: offset + limit < items.length,
});

/** One-pass counts for every user: { userId: {followers, following, reviews} } */
function allCounts() {
  const counts = new Map();
  const get = (id) => counts.get(id) || counts.set(id, { followers: 0, following: 0, reviews: 0 }).get(id);
  for (const [followerId, followees] of Object.entries(store.follows || {})) {
    get(followerId).following = (followees || []).length;
    for (const id of followees || []) get(id).followers += 1;
  }
  for (const list of Object.values(store.reviews || {})) {
    for (const r of list || []) get(r.userId).reviews += 1;
  }
  return counts;
}

/** Trimmed card payload for people/follower lists (smaller than full profile). */
function personCard(user, viewer, counts) {
  const p = publicProfile(user, viewer, counts?.get(user.id));
  return {
    id: p.id, name: p.name, picture: p.picture, avatarStyle: p.avatarStyle,
    isAdmin: p.isAdmin, bio: p.bio.slice(0, 120), location: p.location,
    favouriteLanguages: p.favouriteLanguages, favouriteGenres: p.favouriteGenres,
    followersCount: p.followersCount, reviewsCount: p.reviewsCount,
    isSelf: p.isSelf, isFollowing: p.isFollowing,
  };
}

export function profileSummary(userId, viewer) {
  const user = store.users.find((u) => u.id === userId);
  return user ? publicProfile(user, viewer) : null;
}

function ratingsList(user, catalogById) {
  const dates = store.ratingDates?.[user.id] || {};
  return Object.entries(store.ratings[user.id] || {})
    .map(([movieId, stars]) => {
      const m = catalogById.get(movieId);
      return {
        movieId,
        movieTitle: m?.title || movieId,
        movieYear: m?.year || null,
        language: m?.language || null,
        posterUrl: m?.posterUrl || null,
        hue: m?.hue ?? 36,
        stars,
        ratedAt: dates[movieId] || null,
      };
    })
    .sort((a, b) => b.stars - a.stars
      || String(b.ratedAt || '').localeCompare(String(a.ratedAt || '')));
}

/** Suggested people: shared favourite language/genre first, then most followed. */
export function suggestedPeople(viewer, limit = 6) {
  if (!viewer) return [];
  const counts = allCounts();
  const already = new Set(followingOf(viewer.id));
  const myLangs = new Set(viewer.favouriteLanguages || []);
  const myGenres = new Set(viewer.favouriteGenres || []);
  return store.users
    .filter((u) => u.id !== viewer.id && !already.has(u.id))
    .map((u) => {
      const shared = (u.favouriteLanguages || []).filter((l) => myLangs.has(l)).length * 2
        + (u.favouriteGenres || []).filter((g) => myGenres.has(g)).length;
      return { user: u, shared, followers: counts.get(u.id)?.followers || 0 };
    })
    .sort((a, b) => b.shared - a.shared || b.followers - a.followers
      || a.user.name.localeCompare(b.user.name))
    .slice(0, limit)
    .map(({ user, shared }) => ({
      ...personCard(user, viewer, counts),
      suggestionReason: shared > 0 ? 'Shares your favourite films taste' : 'Popular in the community',
    }));
}

/**
 * Full public profile: header stats, paginated reviews / ratings /
 * followers / following, top-rated films, recent activity, and (only for
 * the owner) completeness + suggestions.
 */
export function profilePayload(user, viewer, catalogById = new Map(), paging = {}) {
  if (!user) return null;
  const { limit, offset } = pageParams(paging);
  const counts = allCounts();
  const byId = new Map(store.users.map((u) => [u.id, u]));
  const card = (id) => (byId.get(id) ? personCard(byId.get(id), viewer, counts) : null);

  const reviews = userReviews(user.id).map((r) => ({
    id: r.id,
    movieId: r.movieId,
    movieTitle: catalogById.get(r.movieId)?.title || r.movieId,
    movieYear: catalogById.get(r.movieId)?.year || null,
    rating: r.rating,
    text: r.text,
    captions: r.captions || [],
    createdAt: r.createdAt,
  }));
  const ratings = ratingsList(user, catalogById);
  const followers = followersOf(user.id).map(card).filter(Boolean);
  const following = followingOf(user.id).map(card).filter(Boolean);

  const activity = [
    ...reviews.slice(0, 10).map((r) => ({
      type: 'review', at: r.createdAt, movieId: r.movieId,
      label: `Reviewed ${r.movieTitle} · ${r.rating}★`,
    })),
    ...ratings.filter((r) => r.ratedAt).slice(0, 10).map((r) => ({
      type: 'rating', at: r.ratedAt, movieId: r.movieId,
      label: `Rated ${r.movieTitle} ${r.stars}★`,
    })),
    ...Object.entries(store.followDates?.[user.id] || {}).map(([id, at]) => ({
      type: 'follow', at, profileId: id,
      label: `Followed ${byId.get(id)?.name || 'a member'}`,
    })),
  ].filter((a) => a.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 12);

  const isSelf = Boolean(viewer && viewer.id === user.id);
  const reviewsPage = page(reviews, { limit, offset });
  const followersPage = page(followers, { limit, offset });
  const followingPage = page(following, { limit, offset });
  const ratingsPage = page(ratings, { limit, offset });
  return {
    profile: publicProfile(user, viewer, counts.get(user.id)),
    // First page inline (back-compatible arrays) + pagination metadata.
    reviews: reviewsPage.items,
    followers: followersPage.items,
    following: followingPage.items,
    ratings: ratingsPage.items,
    topRated: ratings.filter((r) => r.stars >= 4).slice(0, 8),
    activity,
    pagination: {
      limit, offset,
      reviews: { total: reviewsPage.total, hasMore: reviewsPage.hasMore },
      followers: { total: followersPage.total, hasMore: followersPage.hasMore },
      following: { total: followingPage.total, hasMore: followingPage.hasMore },
      ratings: { total: ratingsPage.total, hasMore: ratingsPage.hasMore },
    },
    completeness: isSelf ? profileCompleteness(user) : null,
    suggestions: isSelf ? suggestedPeople(viewer) : [],
    signedIn: Boolean(viewer),
  };
}

export function peoplePayload(viewer, query = '', paging = {}) {
  const q = String(query || '').trim().toLowerCase();
  const counts = allCounts();
  const { limit, offset } = pageParams(
    paging.limit || paging.offset ? paging : { limit: 60, offset: 0 });
  const all = store.users
    .filter((u) => !q || u.name.toLowerCase().includes(q)
      || (u.bio || '').toLowerCase().includes(q)
      || (u.location || '').toLowerCase().includes(q))
    .map((u) => personCard(u, viewer, counts))
    .sort((a, b) =>
      b.followersCount - a.followersCount ||
      b.reviewsCount - a.reviewsCount ||
      a.name.localeCompare(b.name));
  const { items, total, hasMore } = page(all, { limit, offset });
  return {
    people: items,
    count: total,
    pagination: { limit, offset, total, hasMore },
    suggestions: viewer && !q ? suggestedPeople(viewer) : [],
    signedIn: Boolean(viewer),
  };
}
