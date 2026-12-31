-- Movie Discovery Website — PostgreSQL schema
-- Apply on Railway PostgreSQL (or any Postgres):  psql "$DATABASE_URL" -f db/schema.sql
-- The app also auto-creates `app_state` (JSONB state store) when DATABASE_URL
-- is set; the relational tables below are the production data model the
-- repository layer maps onto as features move from state-store to tables.

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movie_cache (
  tmdb_id       int PRIMARY KEY,
  title         text NOT NULL,
  release_date  date,
  genres        text[] NOT NULL DEFAULT '{}',
  language      text,
  country       text,
  rating        numeric(3,1),
  payload       jsonb NOT NULL,
  search_vector tsvector GENERATED ALWAYS AS (
                  to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(language,''))
                ) STORED,
  refreshed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS movie_cache_search_idx ON movie_cache USING gin (search_vector);
CREATE INDEX IF NOT EXISTS movie_cache_release_idx ON movie_cache (release_date);

CREATE TABLE IF NOT EXISTS watchlist (
  user_id  uuid REFERENCES users(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, movie_id)
);

CREATE TABLE IF NOT EXISTS ratings (
  user_id  uuid REFERENCES users(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  stars    int NOT NULL CHECK (stars BETWEEN 1 AND 5),
  PRIMARY KEY (user_id, movie_id)
);

CREATE TABLE IF NOT EXISTS alerts (
  user_id    uuid REFERENCES users(id) ON DELETE CASCADE,
  movie_id   text NOT NULL,
  type       text NOT NULL CHECK (type IN ('trailer','ott')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, movie_id, type)
);

CREATE TABLE IF NOT EXISTS reminders (
  user_id  uuid REFERENCES users(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  PRIMARY KEY (user_id, movie_id)
);

-- Trivia is only ever stored with a verifiable source.
CREATE TABLE IF NOT EXISTS trivia (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id   text NOT NULL,
  text       text NOT NULL,
  source     text NOT NULL,
  source_url text NOT NULL,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- News only from official studio / distributor / verified sources.
CREATE TABLE IF NOT EXISTS news_items (
  id           text PRIMARY KEY,
  movie_id     text,
  title        text NOT NULL,
  source       text NOT NULL,
  url          text NOT NULL,
  published_at timestamptz NOT NULL,
  verified     boolean NOT NULL DEFAULT false,
  verified_by  uuid REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS corrections (
  movie_id   text PRIMARY KEY,
  patch      jsonb NOT NULL,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- JSONB state store used by the current repository layer (lib/store.js).
CREATE TABLE IF NOT EXISTS app_state (
  id         int PRIMARY KEY,
  state      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
