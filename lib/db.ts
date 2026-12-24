import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

// Neon Postgres (pooled DATABASE_URL use karein — host mein "-pooler").
// DATABASE_URL na ho to app crash nahi hoti: landing chalti hai, /app par
// friendly setup screen aati hai. Secret kabhi code/chat mein nahi.
export const dbConfigured = Boolean(process.env.DATABASE_URL);

type Sql = NeonQueryFunction<false, false>;
let client: Sql | null = null;

export function getSql(): Sql {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL set nahi hai");
  }
  if (!client) client = neon(process.env.DATABASE_URL);
  return client;
}

/** Tagged-template query helper: await sql`SELECT ... ${value}` */
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  return getSql()(strings, ...(values as never[]));
}

export type Row = Record<string, unknown>;

// Self-migrating schema (Dukaan Bill pattern): pehli dafa tables ban jati hain,
// alag se migration chalane ki zaroorat nahi. db/schema.sql mein yehi schema hai.
const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     phone TEXT UNIQUE NOT NULL,
     name TEXT NOT NULL,
     password_hash TEXT NOT NULL,
     trial_ends_at TIMESTAMPTZ NOT NULL,
     subscription_ends_at TIMESTAMPTZ,
     blocked BOOLEAN NOT NULL DEFAULT FALSE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS committees (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     monthly_amount INTEGER NOT NULL,
     start_month TEXT NOT NULL,
     is_demo BOOLEAN NOT NULL DEFAULT FALSE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS committees_user_idx ON committees(user_id)`,
  `CREATE TABLE IF NOT EXISTS members (
     id TEXT PRIMARY KEY,
     committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     whatsapp TEXT NOT NULL DEFAULT '',
     turn_order INTEGER NOT NULL DEFAULT 0,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS members_committee_idx ON members(committee_id, turn_order)`,
  `CREATE TABLE IF NOT EXISTS payments (
     id TEXT PRIMARY KEY,
     committee_id TEXT NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
     member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     month_index INTEGER NOT NULL,
     month_key TEXT NOT NULL,
     amount INTEGER NOT NULL,
     paid_at DATE NOT NULL,
     note TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS payments_committee_idx ON payments(committee_id, month_index)`,
  `CREATE INDEX IF NOT EXISTS payments_user_idx ON payments(user_id)`,
  `CREATE TABLE IF NOT EXISTS admin_actions (
     id TEXT PRIMARY KEY,
     action TEXT NOT NULL,
     user_id TEXT,
     detail TEXT NOT NULL DEFAULT '',
     actor TEXT NOT NULL DEFAULT 'admin',
     ip TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
     id BIGSERIAL PRIMARY KEY,
     phone TEXT NOT NULL DEFAULT '',
     ip TEXT NOT NULL DEFAULT '',
     success BOOLEAN NOT NULL DEFAULT FALSE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS login_attempts_idx ON login_attempts(phone, ip, created_at)`,
];

let schemaPromise: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const q = getSql();
      for (const stmt of SCHEMA_STATEMENTS) {
        await q.query(stmt);
      }
    })().catch((err) => {
      schemaPromise = null; // agli request par dobara try
      throw err;
    });
  }
  return schemaPromise;
}
