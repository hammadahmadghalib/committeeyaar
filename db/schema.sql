-- CommitteeYaar cloud schema (Neon Postgres)
-- App self-migrating hai: pehli request par ye tables khud ban jati hain
-- (lib/db.ts ensureSchema). Ye file sirf reference / manual setup ke liye hai.
-- Paisa app mein jama nahi hota — sirf hisaab ke records hain.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,               -- 03001234567 format
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,              -- scrypt salt:hash, plain kabhi nahi
  trial_ends_at TIMESTAMPTZ NOT NULL,       -- signup + 14 din
  subscription_ends_at TIMESTAMPTZ,         -- Rs.499 renew par +30 din
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS committees (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  monthly_amount INTEGER NOT NULL,          -- har member ki qist (Rs)
  start_month TEXT NOT NULL,                -- "YYYY-MM"
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS committees_user_idx ON committees(user_id);

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  turn_order INTEGER NOT NULL DEFAULT 0,    -- baari tarteeb (0 = pehli baari)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS members_committee_idx ON members(committee_id, turn_order);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month_index INTEGER NOT NULL,             -- 0 = pehla month
  month_key TEXT NOT NULL,                  -- "YYYY-MM"
  amount INTEGER NOT NULL,                  -- Rs, partial par qist se kam
  paid_at DATE NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_committee_idx ON payments(committee_id, month_index);
CREATE INDEX IF NOT EXISTS payments_user_idx ON payments(user_id);

-- Admin actions ka record (renew/block/delete/login) — user delete ho jaye
-- tab bhi log rehta hai, is liye user_id par FK nahi.
CREATE TABLE IF NOT EXISTS admin_actions (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  user_id TEXT,
  detail TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL DEFAULT 'admin',
  ip TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Login rate limit / lockout (15 minute mein 8 ghalat try = lock)
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGSERIAL PRIMARY KEY,
  phone TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  success BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_idx ON login_attempts(phone, ip, created_at);
