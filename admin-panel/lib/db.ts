import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

// Main website wala hi Neon database. Admin apni tables khud bana leta hai
// (self-migrating): admin_settings (admin password hash) + admin_actions
// (audit/lockout) — taake main app pehle na bhi khula ho to panel chal jaye.
// DATABASE_URL na ho to friendly error, crash nahi.
export const dbConfigured = Boolean(process.env.DATABASE_URL);

type Sql = NeonQueryFunction<false, false>;
let client: Sql | null = null;

export function getSql(): Sql {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL set nahi hai");
  if (!client) client = neon(process.env.DATABASE_URL);
  return client;
}

export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  return getSql()(strings, ...(values as never[]));
}

export type Row = Record<string, unknown>;

const ADMIN_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admin_settings (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS admin_actions (
     id TEXT PRIMARY KEY,
     action TEXT NOT NULL,
     user_id TEXT,
     detail TEXT NOT NULL DEFAULT '',
     actor TEXT NOT NULL DEFAULT 'admin',
     ip TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
];

let schemaPromise: Promise<void> | null = null;

export function ensureAdminSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const q = getSql();
      for (const stmt of ADMIN_SCHEMA_STATEMENTS) {
        await q.query(stmt);
      }
    })().catch((err) => {
      schemaPromise = null; // agli request par dobara try
      throw err;
    });
  }
  return schemaPromise;
}
