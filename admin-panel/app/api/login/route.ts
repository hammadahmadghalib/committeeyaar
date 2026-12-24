import { dbConfigured } from "@/lib/db";
import {
  adminPhoneMatches, audit, clientIp, getAdminPasswordHash, jsonError,
  normalizePhone, recentFailedLogins, setAdminSession, verifyPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
  if (!dbConfigured) return jsonError("DATABASE_URL set nahi hai. Vercel env check karein.", 503);
  if (!process.env.ADMIN_PHONE) return jsonError("ADMIN_PHONE env set nahi hai.", 503);
  const body = await req.json().catch(() => ({}));
  const phone = normalizePhone(String(body.phone || ""));
  const password = String(body.password || "");
  const ip = clientIp(req);

  if ((await recentFailedLogins(ip)) >= 5) {
    return jsonError("Bohat zyada ghalat try. 15 minute baad dobara try karein.", 429);
  }
  let stored: string | null;
  try {
    stored = await getAdminPasswordHash();
  } catch (err) {
    console.error("admin login db fail:", err);
    return jsonError("Database se masla hai, thodi dair baad dobara try karein.", 503);
  }
  if (!stored) {
    return Response.json(
      { error: "Admin password abhi set nahi hai — pehle setup karein.", needsSetup: true },
      { status: 409 }
    );
  }
  const ok = adminPhoneMatches(phone) && verifyPassword(password, stored);
  if (!ok) {
    await audit("admin_login_failed", null, `phone=${phone}`, ip);
    return jsonError("Number ya password ghalat hai.", 401);
  }
  await audit("admin_login", null, "", ip);
  await setAdminSession();
  return Response.json({ ok: true });
}
