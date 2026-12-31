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
  for (const key of ['users', 'sessions', 'watchlist', 'ratings', 'alerts', 'reminders',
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

export const publicUser = (u) => (u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null);
export const persistenceMode = () => (process.env.DATABASE_URL ? 'postgresql' : 'in-memory');
