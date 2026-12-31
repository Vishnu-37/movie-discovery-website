import crypto from 'crypto';

// Repository abstraction for user/admin state.
// - With DATABASE_URL set: state persists in PostgreSQL table `app_state`
//   (see db/schema.sql for the full relational schema this maps onto).
// - Without it: in-memory per server instance (fine for local/demo;
//   on serverless hosting state resets between instances — documented).
// NOTE: PostgreSQL path is implemented but was not executed in the build
// environment (no PostgreSQL available there).

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(password, salt, 64));
}

function seed() {
  return {
    users: [
      {
        id: 'demo-user',
        name: 'Demo Viewer',
        email: 'demo@moviediscovery.in',
        passwordHash: hashPassword('demo1234', 'demo-salt-fixed'),
        role: 'admin',
      },
    ],
    sessions: {}, // token -> userId
    watchlist: {}, // userId -> [movieId]
    ratings: {}, // userId -> { movieId: stars }
    alerts: {}, // userId -> [{ movieId, type }]
    reminders: {}, // userId -> [movieId]
    triviaOverrides: {}, // movieId -> [{text, source, sourceUrl, sample}]
    newsVerified: {}, // newsId -> boolean
    corrections: {}, // movieId -> { title?, synopsis?, rating? }
    lastUpdated: new Date().toISOString(),
    newsRefreshedAt: null,
    availabilityRefreshedAt: null,
    version: 1,
  };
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
  try { await getPool(); } catch { /* fall back to memory */ }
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
  if (store.users.some((u) => u.email === email.toLowerCase())) return { error: 'Account already exists. Please log in.' };
  const user = {
    id: `user-${crypto.randomUUID()}`,
    name,
    email: email.toLowerCase(),
    passwordHash: hashPassword(password),
    role: 'user',
  };
  store.users.push(user);
  return { user };
}

export function authenticate(email, password) {
  const user = store.users.find((u) => u.email === String(email).toLowerCase());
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
