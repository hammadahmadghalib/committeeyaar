import { dbConfigured, ensureSchema, sql, type Row } from "./db";
import {
  BLOCKED_MESSAGE, RENEW_MESSAGE, accessEndsAt, accessStatus, canWrite,
  daysRemaining, getSessionUserId, jsonError, newId,
} from "./auth";
import { addMonthsKey, seedData, type AppData, type Committee, type Payment } from "./committee";

// Server-side helpers: har query user_id se bandhi hui hai — ek organizer
// doosray ka hisaab kabhi nahi dekh/badalsakta.

export type UserRow = {
  id: string;
  phone: string;
  name: string;
  password_hash: string;
  trial_ends_at: string;
  subscription_ends_at: string | null;
  blocked: boolean;
  created_at: string;
};

export function setupResponse() {
  return jsonError(
    "App abhi setup ho rahi hai. Thori dair mein dobara try karein, ya WhatsApp 0335-9635567 par DEMO likh kar bhejein.",
    503,
    { setup: true }
  );
}

/** DB ready hai? Nahi to friendly 503 response, warna null. */
export async function dbGate(): Promise<Response | null> {
  if (!dbConfigured) return setupResponse();
  try {
    await ensureSchema();
    return null;
  } catch (err) {
    console.error("DB connect/schema fail:", err);
    return setupResponse();
  }
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const rows = (await sql`SELECT * FROM users WHERE id = ${id} LIMIT 1`) as Row[];
  return (rows[0] as UserRow) ?? null;
}

export async function getUserByPhone(phone: string): Promise<UserRow | null> {
  const rows = (await sql`SELECT * FROM users WHERE phone = ${phone} LIMIT 1`) as Row[];
  return (rows[0] as UserRow) ?? null;
}

type AuthResult = { user: UserRow; error?: undefined } | { user?: undefined; error: Response };

/** Login lazmi. Blocked user ko yahin rok dein (data bhi nahi milega). */
export async function requireUser(): Promise<AuthResult> {
  const gate = await dbGate();
  if (gate) return { error: gate };
  const userId = await getSessionUserId();
  if (!userId) return { error: jsonError("Pehle login karein.", 401) };
  const user = await getUserById(userId);
  if (!user) return { error: jsonError("Pehle login karein.", 401) };
  if (user.blocked) return { error: jsonError(BLOCKED_MESSAGE, 403, { blocked: true }) };
  return { user };
}

/** Write gate: trial/subscription khatam ho to 402 + renew message. View hamesha allowed. */
export function writeGate(user: UserRow): Response | null {
  if (canWrite(user)) return null;
  return jsonError(RENEW_MESSAGE, 402, { renew: true });
}

export function publicUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    trialEndsAt: new Date(user.trial_ends_at).toISOString(),
    subscriptionEndsAt: user.subscription_ends_at
      ? new Date(user.subscription_ends_at).toISOString()
      : null,
    accessEndsAt: accessEndsAt(user).toISOString(),
    status: accessStatus(user),
    canWrite: canWrite(user),
    daysRemaining: daysRemaining(user),
    blocked: user.blocked,
  };
}

/** Organizer ka poora hisaab client wali AppData shape mein. */
export async function loadAppData(userId: string): Promise<AppData> {
  const committeeRows = (await sql`
    SELECT * FROM committees WHERE user_id = ${userId} ORDER BY created_at DESC`) as Row[];
  const memberRows = (await sql`
    SELECT * FROM members WHERE user_id = ${userId} ORDER BY turn_order ASC, created_at ASC`) as Row[];
  const paymentRows = (await sql`
    SELECT * FROM payments WHERE user_id = ${userId} ORDER BY paid_at ASC, created_at ASC`) as Row[];

  const committees: Committee[] = committeeRows.map((c) => {
    const members = memberRows
      .filter((m) => m.committee_id === c.id)
      .map((m) => ({ id: String(m.id), name: String(m.name), phone: String(m.whatsapp || "") }));
    return {
      id: String(c.id),
      name: String(c.name),
      qist: Number(c.monthly_amount),
      startMonth: String(c.start_month),
      members,
      payoutOrder: members.map((m) => m.id),
      isDemo: Boolean(c.is_demo),
      createdAt: new Date(String(c.created_at)).toISOString().slice(0, 10),
    };
  });

  const payments: Payment[] = paymentRows.map((p) => ({
    id: String(p.id),
    committeeId: String(p.committee_id),
    memberId: String(p.member_id),
    monthIndex: Number(p.month_index),
    amount: Number(p.amount),
    date: new Date(String(p.paid_at)).toISOString().slice(0, 10),
    note: p.note ? String(p.note) : undefined,
  }));

  return { version: 1, committees, payments };
}

/** Signup par demo committees account mein bana dein (delete ho sakti hain). */
export async function seedDemoForUser(userId: string): Promise<void> {
  const demo = seedData();
  for (const c of demo.committees) {
    const committeeId = newId();
    const memberIdMap = new Map<string, string>();
    await sql`
      INSERT INTO committees (id, user_id, name, monthly_amount, start_month, is_demo)
      VALUES (${committeeId}, ${userId}, ${c.name}, ${c.qist}, ${c.startMonth}, TRUE)`;
    for (let i = 0; i < c.members.length; i++) {
      const m = c.members[i];
      const memberId = newId();
      memberIdMap.set(m.id, memberId);
      await sql`
        INSERT INTO members (id, committee_id, user_id, name, whatsapp, turn_order)
        VALUES (${memberId}, ${committeeId}, ${userId}, ${m.name}, ${m.phone}, ${i})`;
    }
    for (const p of demo.payments.filter((x) => x.committeeId === c.id)) {
      const memberId = memberIdMap.get(p.memberId);
      if (!memberId) continue;
      await sql`
        INSERT INTO payments (id, committee_id, member_id, user_id, month_index, month_key, amount, paid_at, note)
        VALUES (${newId()}, ${committeeId}, ${memberId}, ${userId}, ${p.monthIndex},
                ${addMonthsKey(c.startMonth, p.monthIndex)}, ${p.amount}, ${p.date}, ${p.note || ""})`;
    }
  }
}

export async function audit(action: string, userId: string | null, detail = "", ip = "") {
  try {
    await sql`
      INSERT INTO admin_actions (id, action, user_id, detail, actor, ip)
      VALUES (${newId()}, ${action}, ${userId}, ${detail.slice(0, 500)}, 'system', ${ip})`;
  } catch (err) {
    console.error("audit fail:", err);
  }
}

/** Login rate limit: 15 minute mein 8 ghalat try = lockout. */
export async function loginLocked(phone: string, ip: string): Promise<boolean> {
  try {
    const rows = (await sql`
      SELECT count(*)::int AS n FROM login_attempts
      WHERE success = FALSE AND created_at > now() - interval '15 minutes'
        AND (phone = ${phone} OR ip = ${ip})`) as Row[];
    return Number(rows[0]?.n || 0) >= 8;
  } catch {
    return false;
  }
}

export async function recordLoginAttempt(phone: string, ip: string, success: boolean) {
  try {
    await sql`INSERT INTO login_attempts (phone, ip, success) VALUES (${phone}, ${ip}, ${success})`;
  } catch (err) {
    console.error("login attempt record fail:", err);
  }
}
