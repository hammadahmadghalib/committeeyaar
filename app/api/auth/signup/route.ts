import { sql } from "@/lib/db";
import {
  cleanText, clientIp, hashPassword, isValidPhone, jsonError, newId,
  normalizePhone, setSession,
} from "@/lib/auth";
import {
  dbGate, getUserByPhone, loadAppData, publicUser, recordLoginAttempt, seedDemoForUser,
} from "@/lib/server";

export async function POST(req: Request) {
  const gate = await dbGate();
  if (gate) return gate;
  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 80);
  const phone = normalizePhone(String(body.phone || ""));
  const password = String(body.password || "");
  const wantDemo = body.demo !== false;
  const ip = clientIp(req);

  if (name.length < 2) return jsonError("Apna naam likhein.");
  if (!isValidPhone(phone)) return jsonError("Sahi mobile number likhein, maslan 0300-1234567.");
  if (password.length < 6) return jsonError("Password kam se kam 6 harf/number ka rakhein.");

  try {
    if (await getUserByPhone(phone)) {
      return jsonError("Ye number pehle se registered hai. Login karein.", 409);
    }
    const userId = newId();
    const trialEnds = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    await sql`
      INSERT INTO users (id, phone, name, password_hash, trial_ends_at)
      VALUES (${userId}, ${phone}, ${name}, ${hashPassword(password)}, ${trialEnds.toISOString()})`;
    if (wantDemo) {
      try { await seedDemoForUser(userId); } catch (e) { console.error("demo seed fail:", e); }
    }
    await recordLoginAttempt(phone, ip, true);
    await setSession(userId);
    const rows = await sql`SELECT * FROM users WHERE id = ${userId}`;
    return Response.json({
      user: publicUser(rows[0] as never),
      data: await loadAppData(userId),
      message: "Account ban gaya! 14 din bilkul FREE — demo committee tayyar hai, chala kar dekhein.",
    });
  } catch (err) {
    console.error("signup fail:", err);
    return jsonError("Account nahi ban saka. Thori dair mein dobara try karein.", 500);
  }
}
