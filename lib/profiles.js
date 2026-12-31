// Server-side public profile payloads. Privacy rule: never expose email,
// passwordHash or googleId — only id, name, picture, admin badge, counts.
import {
  store, publicProfile, followersOf, followingOf, userReviews,
} from './store';

export function profileSummary(userId, viewer) {
  const user = store.users.find((u) => u.id === userId);
  return user ? publicProfile(user, viewer) : null;
}

/** Full public profile: counts, follower/following lists, reviews. */
export function profilePayload(user, viewer, catalogById = new Map()) {
  if (!user) return null;
  const reviews = userReviews(user.id).map((r) => ({
    id: r.id,
    movieId: r.movieId,
    movieTitle: catalogById.get(r.movieId)?.title || r.movieId,
    movieYear: catalogById.get(r.movieId)?.year || null,
    rating: r.rating,
    text: r.text,
    captions: r.captions || [],
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
  return {
    profile: publicProfile(user, viewer),
    followers: followersOf(user.id)
      .map((id) => profileSummary(id, viewer)).filter(Boolean),
    following: followingOf(user.id)
      .map((id) => profileSummary(id, viewer)).filter(Boolean),
    reviews,
    signedIn: Boolean(viewer),
  };
}

export function peoplePayload(viewer, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const people = store.users
    .filter((u) => !q || u.name.toLowerCase().includes(q))
    .map((u) => publicProfile(u, viewer))
    .sort((a, b) =>
      b.followersCount - a.followersCount ||
      b.reviewsCount - a.reviewsCount ||
      a.name.localeCompare(b.name));
  return { people, count: people.length, signedIn: Boolean(viewer) };
}
