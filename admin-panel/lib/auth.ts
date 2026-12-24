import crypto from "crypto";
import { cookies } from "next/headers";
import { dbConfigured, ensureAdminSchema, sql } from "./db";

// ===== Admin-only auth. Sirf Hamad: ADMIN_PHONE + password (scrypt hash
// DB ki admin_settings table mein) + lockout + audit log. Password pehli
// dafa panel khulte hi setup screen se set hota hai — hash banane ya
// password chat mein bhejne ki zaroorat nahi. Ek dafa set ho jaye to setup
// hamesha ke liye band. Koi 2FA / IP allowlist nahi (Hamad ne mana kiya tha).
// Main website par is panel ka koi link nahi hai. =====

const SECRET = process.env.ADMIN_SESSION_SECRET || "dev-only-change-me";
const COOKIE = "cy_admin_session";
const SESSION_MS = 12 * 60 * 60 * 1000; // 12 ghantay

export function normalizePhone(phone: string): string {
  let digits = (phone || "").replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = "0" + digits.slice(2);
  if (digits.length === 10 && digits.startsWith("3")) digits = "0" + digits;
  return digits;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  return salt + ":" + crypto.scryptSync(password, salt, 64).toString("hex");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = (stored || "").split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}


const PASSWORD_KEY = "password_hash";

export function adminPhoneMatches(phone: string): boolean {
  const expected = process.env.ADMIN_PHONE;
  return Boolean(expected) && normalizePhone(phone) === normalizePhone(expected as string);
}

/** Naye password ke rules. Error message ya null (theek hai). */
export function validateNewPassword(password: string, confirm: string): string | null {
  if (!password || password.length < 8) return "Password kam az kam 8 characters ka rakhein.";
  if (password.length > 200) return "Password bohat lamba hai (max 200 characters).";
  if (password !== confirm) return "Dono password ek jaisay nahi hain, dobara likhein.";
  return null;
}

/**
 * Maujooda admin password hash: pehle DB (admin_settings), warna legacy
 * ADMIN_PASSWORD_HASH env (purani deploy ke liye, ab zaroori nahi).
 * Dono na hon to null = pehli dafa setup chahiye.
 */
export async function getAdminPasswordHash(): Promise<string | null> {
  await ensureAdminSchema();
  const rows = await sql`
    SELECT value FROM admin_settings WHERE key = ${PASSWORD_KEY}`;
  const value = (rows[0] as Record<string, unknown> | undefined)?.value;
  if (typeof value === "string" && value) return value;
  return process.env.ADMIN_PASSWORD_HASH || null;
}

export async function isAdminPasswordSet(): Promise<boolean> {
  return (await getAdminPasswordHash()) !== null;
}

/**
 * Pehli dafa password set — atomic: INSERT ... ON CONFLICT DO NOTHING,
 * is liye do requests ek saath aayein to sirf pehli jeet-ti hai aur setup
 * dobara kabhi nahi khulta. True = set ho gaya, false = pehle se set tha.
 */
export async function setAdminPasswordFirstTime(password: string): Promise<boolean> {
  await ensureAdminSchema();
  if (await getAdminPasswordHash()) return false; // DB ya legacy env: pehle se set
  const hash = hashPassword(password);
  await sql`
    INSERT INTO admin_settings (key, value)
    VALUES (${PASSWORD_KEY}, ${hash})
    ON CONFLICT (key) DO NOTHING`;
  // Race check: jo hash DB mein hai wohi hamara ho to setup hamari hui,
  // warna koi aur pehle set kar chuka tha.
  const rows = await sql`
    SELECT value FROM admin_settings WHERE key = ${PASSWORD_KEY}`;
  return (rows[0] as Record<string, unknown> | undefined)?.value === hash;
}

/** Login ke baad password badalna (DB mein naya hash; env legacy bhi override). */
export async function updateAdminPassword(password: string): Promise<void> {
  await ensureAdminSchema();
  await sql`
    INSERT INTO admin_settings (key, value, updated_at)
    VALUES (${PASSWORD_KEY}, ${hashPassword(password)}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown";
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export async function setAdminSession() {
  const payload = Buffer.from(
    JSON.stringify({ admin: true, exp: Date.now() + SESSION_MS })
  ).toString("base64url");
  const store = await cookies();
  store.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = sign(payload);
  if (signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return data.admin === true && data.exp > Date.now();
  } catch {
    return false;
  }
}

/** Har admin API ke shuru mein: login + DB check. Error Response ya null. */
export async function adminGate(): Promise<Response | null> {
  if (!dbConfigured) {
    return jsonError("DATABASE_URL set nahi hai. Vercel env check karein.", 503);
  }
  if (!(await isAdmin())) return jsonError("Pehle admin login karein.", 401);
  return null;
}

export async function audit(action: string, userId: string | null, detail = "", ip = "") {
  try {
    await ensureAdminSchema();
    await sql`
      INSERT INTO admin_actions (id, action, user_id, detail, actor, ip)
      VALUES (${crypto.randomUUID()}, ${action}, ${userId}, ${detail.slice(0, 500)}, 'admin', ${ip})`;
  } catch (err) {
    console.error("audit fail:", err);
  }
}

export async function recentFailedLogins(ip: string): Promise<number> {
  try {
    await ensureAdminSchema();
    const rows = await sql`
      SELECT count(*)::int AS n FROM admin_actions
      WHERE action = 'admin_login_failed' AND ip = ${ip}
        AND created_at > now() - interval '15 minutes'`;
    return Number((rows[0] as Record<string, unknown>)?.n || 0);
  } catch {
    return 0;
  }
}

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function cleanText(value: unknown, max = 200): string {
  return String(value ?? "").trim().slice(0, max);
}
