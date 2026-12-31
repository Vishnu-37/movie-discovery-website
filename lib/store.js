import crypto from 'crypto';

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
    'reviews', 'reviewTranslations', 'triviaOverrides', 'newsVerified', 'corrections']) {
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

export function userFromRequest(req) {
  const cookie = req.headers.get('cookie') || '';
  const match = cookie.match(/mdw_session=([^;]+)/);
  const token = match?.[1] || req.headers.get('x-session-token');
  if (!token) return null;
  const userId = store.sessions[token];
  return store.users.find((u) => u.id === userId) || null;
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
    };
    store.users.push(user);
    return user;
  }
  if (googleId && user.googleId !== googleId) user.googleId = googleId;
  if (picture && !user.picture) user.picture = picture;
  return user;
}

export const publicUser = (u) => (u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null);
export const persistenceMode = () => (process.env.DATABASE_URL ? 'postgresql' : 'in-memory');
