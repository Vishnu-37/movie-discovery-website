import crypto from 'crypto';
import {
  FAVOURITE_LANGUAGES, FAVOURITE_GENRES, AVATAR_STYLES, BANNER_STYLES,
  BIO_MAX, LOCATION_MAX, NAME_MAX,
} from './profile-options.js';

// Repository abstraction for user/admin state.
// - With DATABASE_URL set: state persists in PostgreSQL table `app_state`
//   (see db/schema.sql for the full relational schema this maps onto).
// - Without it: in-memory per server instance (fine for local/demo;
//   on serverless hosting state resets between instances — documented).
// NOTE: PostgreSQL path is implemented but was not executed in the build
// environment (no PostgreSQL available there).

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function seed() {
  return {
    users: [], // no seeded/demo accounts — admin comes from env only
    sessions: {}, // token -> userId
    passwordResets: {}, // sha256(token) -> { userId, expiresAt, createdAt }
    watchlist: {}, // userId -> [movieId]
    ratings: {}, // userId -> { movieId: stars }
    alerts: {}, // userId -> [{ movieId, type }]
    reminders: {}, // userId -> [movieId]
    follows: {}, // followerId -> [followeeId]
    followDates: {}, // followerId -> { followeeId: ISO date } (activity feed)
    ratingDates: {}, // userId -> { movieId: ISO date } (activity feed)
    reviews: {}, // movieId -> [{ id, userId, name, rating, text, captions, createdAt, updatedAt }]
    reviewTranslations: {}, // reviewId -> { [lang]: { text, source, translatedAt } }
    triviaOverrides: {}, // movieId -> [{text, source, sourceUrl, sample}]
    newsVerified: {}, // newsId -> boolean
    corrections: {}, // movieId -> { title?, synopsis?, rating? }
    lastUpdated: new Date().toISOString(),
    newsRefreshedAt: null,
    availabilityRefreshedAt: null,
    version: 1,
  };
}

// The old seeded demo admin. It must never survive into a live deployment:
// persisted state (Postgres) may still contain it, so it is removed —
// account and sessions — on every state load.
const LEGACY_DEMO_EMAIL = 'demo@moviediscovery.in';
const LEGACY_DEMO_ID = 'demo-user';

/**
 * Admin policy, applied on every loadState():
 * - The legacy demo account is deleted (with its sessions).
 * - The ONLY admin is the one configured server-side via ADMIN_EMAIL +
 *   ADMIN_PASSWORD_HASH (salt:hex scrypt, see hashPassword /
 *   scripts/hash-password.mjs). When set, that user is created/updated
 *   with role 'admin' and exactly that password hash.
 * - Every other user is demoted to role 'user'. With no admin env vars,
 *   there is no admin account at all.
 * Returns true when state changed (so the caller can persist).
 */
export function applyAdminPolicy() {
  let changed = false;
  for (const key of ['users', 'sessions', 'passwordResets', 'watchlist', 'ratings', 'alerts', 'reminders',
    'reviews', 'reviewTranslations', 'triviaOverrides', 'newsVerified', 'corrections', 'follows',
    'followDates', 'ratingDates']) {
    if (store[key] == null) { store[key] = key === 'users' ? [] : {}; changed = true; }
  }
  const demoIds = new Set(
    store.users
      .filter((u) => u.id === LEGACY_DEMO_ID || String(u.email).toLowerCase() === LEGACY_DEMO_EMAIL)
      .map((u) => u.id)
  );
  // If the configured admin IS that email, it is recreated below from env
  // with the env password hash — the old demo password never works.
  if (demoIds.size) {
    store.users = store.users.filter((u) => !demoIds.has(u.id));
    for (const [token, userId] of Object.entries(store.sessions)) {
      if (demoIds.has(userId)) delete store.sessions[token];
    }
    changed = true;
  }
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const configured = Boolean(adminEmail && adminHash.includes(':'));
  for (const u of store.users) {
    if (u.role === 'admin' && !(configured && String(u.email).toLowerCase() === adminEmail)) {
      u.role = 'user';
      changed = true;
    }
  }
  if (configured) {
    let admin = store.users.find((u) => String(u.email).toLowerCase() === adminEmail);
    if (!admin) {
      admin = {
        id: `user-${crypto.randomUUID()}`,
        name: (process.env.ADMIN_NAME || '').trim() || 'Admin',
        email: adminEmail,
        passwordHash: adminHash,
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
      store.users.push(admin);
      changed = true;
    } else {
      if (admin.role !== 'admin') { admin.role = 'admin'; changed = true; }
      if (admin.passwordHash !== adminHash) { admin.passwordHash = adminHash; changed = true; }
      const adminName = (process.env.ADMIN_NAME || '').trim();
      if (adminName && admin.name !== adminName) { admin.name = adminName; changed = true; }
    }
  }
  return changed;
}

const g = globalThis;
if (!g.__mdwStore) g.__mdwStore = seed();
export const store = g.__mdwStore;

let pgPool = null;
async function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pgPool) {
    const { Pool } = await import('pg');
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    await pgPool.query(
      'CREATE TABLE IF NOT EXISTS app_state (id int PRIMARY KEY, state jsonb NOT NULL, updated_at timestamptz DEFAULT now())'
    );
    const { rows } = await pgPool.query('SELECT state FROM app_state WHERE id = 1');
    if (rows[0]?.state) Object.assign(store, rows[0].state);
  }
  return pgPool;
}

export async function loadState() {
  let pool = null;
  try { pool = await getPool(); } catch { /* fall back to memory */ }
  if (applyAdminPolicy() && pool) {
    try {
      await pool.query(
        'INSERT INTO app_state (id, state) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET state = $1, updated_at = now()',
        [JSON.stringify(store)]
      );
    } catch { /* in-memory state still applies for this instance */ }
  }
  return store;
}

export async function saveState() {
  store.lastUpdated = new Date().toISOString();
  store.version += 1;
  try {
    const pool = await getPool();
    if (pool) {
      await pool.query(
        'INSERT INTO app_state (id, state) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET state = $1, updated_at = now()',
        [JSON.stringify(store)]
      );
    }
  } catch { /* in-memory state still applies for this instance */ }
  return store;
}

export function createUser(name, email, password) {
  // Signup can never create an admin: role is always 'user'. The only
  // admin is bootstrapped from ADMIN_EMAIL/ADMIN_PASSWORD_HASH env vars.
  if (store.users.some((u) => u.email === email.trim().toLowerCase())) return { error: 'An account with this email already exists. Please sign in.' };
  const user = {
    id: `user-${crypto.randomUUID()}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash: hashPassword(password),
    role: 'user',
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  return { user };
}

export function authenticate(email, password) {
  const user = store.users.find((u) => u.email === String(email).trim().toLowerCase());
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  const token = crypto.randomUUID();
  store.sessions[token] = user.id;
  return { user, token };
}

export function sessionTokensFromRequest(req) {
  const cookie = req.headers.get('cookie') || '';
  const match = cookie.match(/(?:^|;\s*)mdw_session=([^;]+)/);
  const tokens = [];
  if (match?.[1]) tokens.push(decodeURIComponent(match[1]));
  const headerToken = req.headers.get('x-session-token');
  if (headerToken && !tokens.includes(headerToken)) tokens.push(headerToken);
  return tokens;
}

export function userFromRequest(req) {
  for (const token of sessionTokensFromRequest(req)) {
    const userId = store.sessions[token];
    const user = store.users.find((u) => u.id === userId);
    if (user) return user;
  }
  return null;
}

/** Invalidate every session token presented with the request (logout). */
export function destroyRequestSessions(req) {
  let removed = 0;
  for (const token of sessionTokensFromRequest(req)) {
    if (token in store.sessions) { delete store.sessions[token]; removed += 1; }
  }
  return removed;
}

export function createSession(user) {
  const token = crypto.randomUUID();
  store.sessions[token] = user.id;
  return token;
}

export const isAdminEmail = (email) => {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  return Boolean(adminEmail) && String(email || '').trim().toLowerCase() === adminEmail;
};

// --- Forgot / reset password ---------------------------------------------
// Only the SHA-256 hash of the reset token is stored, so a state leak does
// not hand out usable reset links. Tokens are single-use, expire after
// 1 hour, and issuing a new one invalidates previous ones for that user.
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const hashResetToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

/**
 * Issue a reset token for an email. Returns { user, token } or null when
 * there is no such account — or when the email is the env-configured
 * admin: the admin password is managed via ADMIN_PASSWORD_HASH in the
 * hosting env, so no reset token is ever issued for it (callers still
 * return the same generic response, so this is not observable).
 */
export function createPasswordReset(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || isAdminEmail(normalized)) return null;
  const user = store.users.find((u) => u.email === normalized);
  if (!user) return null;
  for (const [hash, entry] of Object.entries(store.passwordResets)) {
    if (entry.userId === user.id) delete store.passwordResets[hash];
  }
  const token = crypto.randomBytes(32).toString('base64url');
  store.passwordResets[hashResetToken(token)] = {
    userId: user.id,
    createdAt: Date.now(),
    expiresAt: Date.now() + RESET_TOKEN_TTL_MS,
  };
  return { user, token };
}

/**
 * Consume a reset token and set the new password. Invalidates the token
 * and every existing session for the user. Returns { user } or
 * { error } with a generic message (expired vs unknown not distinguished
 * beyond "invalid or expired").
 */
export function resetPasswordWithToken(token, newPassword) {
  if (!token || typeof newPassword !== 'string' || newPassword.length < 8) {
    return { error: 'Please choose a password of at least 8 characters.' };
  }
  const hash = hashResetToken(token);
  const entry = store.passwordResets[hash];
  // Opportunistically drop expired tokens.
  const now = Date.now();
  for (const [h, e] of Object.entries(store.passwordResets)) {
    if (e.expiresAt <= now) delete store.passwordResets[h];
  }
  if (!entry || entry.expiresAt <= now) {
    return { error: 'This reset link is invalid or has expired. Please request a new one.' };
  }
  const user = store.users.find((u) => u.id === entry.userId);
  delete store.passwordResets[hash];
  if (!user) return { error: 'This reset link is invalid or has expired. Please request a new one.' };
  user.passwordHash = hashPassword(newPassword);
  for (const [sessionToken, userId] of Object.entries(store.sessions)) {
    if (userId === user.id) delete store.sessions[sessionToken];
  }
  return { user };
}

// --- Continue with Google --------------------------------------------------
export const googleConfigured = () =>
  Boolean((process.env.GOOGLE_CLIENT_ID || '').trim() && (process.env.GOOGLE_CLIENT_SECRET || '').trim());

/**
 * Find the account for a verified Google profile, creating or linking as
 * needed. An existing account with the same email is linked (googleId
 * stored) and keeps its role — the env admin stays admin. New accounts
 * are always role 'user' with a random unusable password hash (they can
 * set a password later via forgot-password).
 */
export function findOrCreateGoogleUser({ email, name, googleId, picture }) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  let user = store.users.find((u) => u.email === normalized);
  if (!user && googleId) user = store.users.find((u) => u.googleId === googleId);
  if (!user) {
    user = {
      id: `user-${crypto.randomUUID()}`,
      name: (name || '').trim() || normalized.split('@')[0],
      email: normalized,
      passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
      role: 'user',
      googleId: googleId || undefined,
      picture: picture || undefined,
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    return user;
  }
  if (googleId && user.googleId !== googleId) user.googleId = googleId;
  if (picture && !user.picture) user.picture = picture;
  return user;
}

export const publicUser = (u) => (u ? {
  id: u.id, name: u.name, email: u.email, role: u.role,
  picture: u.picture || null, createdAt: u.createdAt || null,
  bio: u.bio || '', location: u.location || '',
  favouriteLanguages: u.favouriteLanguages || [],
  favouriteGenres: u.favouriteGenres || [],
  avatarStyle: u.avatarStyle || 'amber', bannerStyle: u.bannerStyle || 'cinema',
} : null);

// --- Public profiles + follows -------------------------------------------
// Public profile data NEVER includes email, passwordHash or googleId.
export const followersOf = (userId) =>
  Object.entries(store.follows || {})
    .filter(([, followees]) => Array.isArray(followees) && followees.includes(userId))
    .map(([followerId]) => followerId);
export const followingOf = (userId) => [...(store.follows?.[userId] || [])];
export const isFollowing = (followerId, followeeId) =>
  Boolean(followerId && followingOf(followerId).includes(followeeId));

export function userReviews(userId) {
  const out = [];
  for (const [movieId, list] of Object.entries(store.reviews || {})) {
    for (const review of list || []) {
      if (review.userId === userId) out.push({ ...review, movieId });
    }
  }
  return out.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function publicProfile(user, viewer = null, counts = null) {
  if (!user) return null;
  const ratings = Object.values(store.ratings[user.id] || {});
  return {
    id: user.id,
    name: user.name,
    picture: user.picture || null,
    avatarStyle: AVATAR_STYLES[user.avatarStyle] ? user.avatarStyle : 'amber',
    bannerStyle: BANNER_STYLES[user.bannerStyle] ? user.bannerStyle : 'cinema',
    bio: user.bio || '',
    location: user.location || '',
    favouriteLanguages: user.favouriteLanguages || [],
    favouriteGenres: user.favouriteGenres || [],
    isAdmin: user.role === 'admin',
    createdAt: user.createdAt || null,
    followersCount: counts?.followers ?? followersOf(user.id).length,
    followingCount: counts?.following ?? followingOf(user.id).length,
    reviewsCount: counts?.reviews ?? userReviews(user.id).length,
    watchlistCount: (store.watchlist[user.id] || []).length,
    ratingsCount: ratings.length,
    avgRatingGiven: ratings.length
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
      : null,
    isSelf: Boolean(viewer && viewer.id === user.id),
    isFollowing: isFollowing(viewer?.id, user.id),
  };
}

/** Profile completeness checklist (own profile nudges). */
export function profileCompleteness(user) {
  if (!user) return null;
  const items = [
    { key: 'name', label: 'Add your name', done: Boolean(user.name?.trim()), href: '#edit-profile' },
    { key: 'bio', label: 'Write a short bio', done: Boolean(user.bio?.trim()), href: '#edit-profile' },
    { key: 'location', label: 'Add your city', done: Boolean(user.location?.trim()), href: '#edit-profile' },
    { key: 'favourites', label: 'Pick favourite languages & genres',
      done: Boolean(user.favouriteLanguages?.length && user.favouriteGenres?.length), href: '#edit-profile' },
    { key: 'review', label: 'Write your first review', done: userReviews(user.id).length > 0, href: '/library' },
    { key: 'watchlist', label: 'Add a film to your watchlist',
      done: (store.watchlist[user.id] || []).length > 0, href: '/library' },
    { key: 'follow', label: 'Follow another film lover', done: followingOf(user.id).length > 0, href: '/people' },
  ];
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), done, total: items.length, items };
}

const cleanText = (v) => String(v ?? '').replace(/[<>\u0000-\u001f\u007f]/g, '').trim();
const cleanChips = (v, allowed, max) => {
  if (!Array.isArray(v)) return null;
  return [...new Set(v.filter((x) => allowed.includes(x)))].slice(0, max);
};

/**
 * Update the signed-in user's OWN profile. Only whitelisted fields are
 * accepted (email/role/password can never change here); text is stripped
 * of angle brackets/control chars so no HTML can be stored.
 */
export function updateOwnProfile(user, patch = {}) {
  if (!user) return { error: 'Please sign in to edit your profile.', status: 401 };
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return { error: 'Invalid profile update.', status: 400 };
  }
  if (patch.id != null && patch.id !== user.id) {
    return { error: 'You can only edit your own profile.', status: 403 };
  }
  const next = {};
  if ('name' in patch) {
    next.name = cleanText(patch.name).replace(/\s+/g, ' ');
    if (next.name.length < 2 || next.name.length > NAME_MAX) {
      return { error: `Display name must be 2–${NAME_MAX} characters.`, status: 400 };
    }
  }
  if ('bio' in patch) {
    next.bio = cleanText(patch.bio);
    if (next.bio.length > BIO_MAX) return { error: `Bio must be ${BIO_MAX} characters or less.`, status: 400 };
  }
  if ('location' in patch) {
    next.location = cleanText(patch.location).replace(/\s+/g, ' ');
    if (next.location.length > LOCATION_MAX) {
      return { error: `Location must be ${LOCATION_MAX} characters or less.`, status: 400 };
    }
  }
  if ('favouriteLanguages' in patch) {
    next.favouriteLanguages = cleanChips(patch.favouriteLanguages, FAVOURITE_LANGUAGES, 6);
    if (!next.favouriteLanguages) return { error: 'Favourite languages must be a list.', status: 400 };
  }
  if ('favouriteGenres' in patch) {
    next.favouriteGenres = cleanChips(patch.favouriteGenres, FAVOURITE_GENRES, 6);
    if (!next.favouriteGenres) return { error: 'Favourite genres must be a list.', status: 400 };
  }
  if ('avatarStyle' in patch) {
    if (!AVATAR_STYLES[patch.avatarStyle]) return { error: 'Unknown avatar style.', status: 400 };
    next.avatarStyle = patch.avatarStyle;
  }
  if ('bannerStyle' in patch) {
    if (!BANNER_STYLES[patch.bannerStyle]) return { error: 'Unknown banner style.', status: 400 };
    next.bannerStyle = patch.bannerStyle;
  }
  Object.assign(user, next);
  return { user };
}

export function followUser(follower, followeeId) {
  if (!follower) return { error: 'Please sign in to follow people.', status: 401 };
  const followee = store.users.find((u) => u.id === followeeId);
  if (!followee) return { error: 'Profile not found.', status: 404 };
  if (followee.id === follower.id) return { error: 'You cannot follow yourself.', status: 400 };
  if (!store.follows) store.follows = {};
  const list = store.follows[follower.id] || (store.follows[follower.id] = []);
  if (!list.includes(followee.id)) {
    list.push(followee.id);
    (store.followDates[follower.id] ||= {})[followee.id] = new Date().toISOString();
  }
  return { followee };
}

export function unfollowUser(follower, followeeId) {
  if (!follower) return { error: 'Please sign in to follow people.', status: 401 };
  const followee = store.users.find((u) => u.id === followeeId);
  if (!followee) return { error: 'Profile not found.', status: 404 };
  if (store.follows?.[follower.id]) {
    store.follows[follower.id] = store.follows[follower.id].filter((id) => id !== followee.id);
    if (store.followDates?.[follower.id]) delete store.followDates[follower.id][followee.id];
  }
  return { followee };
}
export const persistenceMode = () => (process.env.DATABASE_URL ? 'postgresql' : 'in-memory');
