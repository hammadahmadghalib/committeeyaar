import crypto from "crypto";
import { cookies } from "next/headers";

// Organizer auth: mobile number + scrypt password hash + signed httpOnly
// session cookie. Dukaan Bill wala hi pattern. Koi 2FA / IP allowlist nahi
// (Hamad ne explicitly mana kiya tha).

const SECRET = process.env.SESSION_SECRET || "dev-only-change-me";
const COOKIE = "cy_session";
const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 din

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = (stored || "").split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

/** +92 300 1234567 / 0300-1234567 -> 03001234567 */
export function normalizePhone(phone: string): string {
  let digits = (phone || "").replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = "0" + digits.slice(2);
  if (digits.length === 10 && digits.startsWith("3")) digits = "0" + digits;
  return digits;
}

export function isValidPhone(phone: string): boolean {
  return /^03\d{9}$/.test(normalizePhone(phone));
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown";
}

// ---- Session cookie (httpOnly, HMAC signed) ----
function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function makeSessionToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ userId, exp: now + SESSION_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function parseSessionToken(token: string | undefined, now = Date.now()): { userId: string } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!data.userId || !data.exp || data.exp < now) return null;
    return { userId: String(data.userId) };
  } catch {
    return null;
  }
}

export async function setSession(userId: string) {
  const store = await cookies();
  store.set(COOKIE, makeSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies();
  return parseSessionToken(store.get(COOKIE)?.value)?.userId ?? null;
}

// ---- Trial / subscription gate ----
export type AccessUser = {
  trial_ends_at: string | Date;
  subscription_ends_at: string | Date | null;
  blocked: boolean;
};

export function accessEndsAt(user: AccessUser): Date {
  const trial = new Date(user.trial_ends_at).getTime();
  const sub = user.subscription_ends_at ? new Date(user.subscription_ends_at).getTime() : 0;
  return new Date(Math.max(trial, sub));
}

/** Likhnay (nayi entry) ki ijazat hai? Trial ya subscription chal raha ho. */
export function canWrite(user: AccessUser, now = new Date()): boolean {
  return !user.blocked && accessEndsAt(user).getTime() > now.getTime();
}

export function daysRemaining(user: AccessUser, now = new Date()): number {
  const ms = accessEndsAt(user).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

export function accessStatus(user: AccessUser, now = new Date()): "blocked" | "paid" | "trial" | "expired" {
  if (user.blocked) return "blocked";
  if (user.subscription_ends_at && new Date(user.subscription_ends_at).getTime() > now.getTime()) return "paid";
  if (new Date(user.trial_ends_at).getTime() > now.getTime()) return "trial";
  return "expired";
}

export const RENEW_MESSAGE =
  "Aap ka free trial / package khatam ho gaya hai. Hisaab dekh sakte hain, nayi entry ke liye renew karein: Rs. 499 Easypaisa/JazzCash par bhejein, screenshot WhatsApp 0335-9635567 par bhejein, 30 din renew ho jayega.";

export const BLOCKED_MESSAGE =
  "Aap ka account band hai. Madad ke liye WhatsApp 0335-9635567 par message karein.";

// ---- Chhoti helpers ----
export function jsonError(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return Response.json({ error: message, ...extra }, { status });
}

export function cleanText(value: unknown, max = 200): string {
  return String(value ?? "").trim().slice(0, max);
}

export function cleanInt(value: unknown, min = 0, max = 100_000_000): number {
  const n = Math.round(Number(value) || 0);
  return Math.min(max, Math.max(min, n));
}

export function newId(): string {
  return crypto.randomUUID();
}
