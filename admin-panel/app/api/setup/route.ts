import { dbConfigured } from "@/lib/db";
import {
  adminPhoneMatches, audit, clientIp, jsonError, recentFailedLogins,
  setAdminPasswordFirstTime, setAdminSession, validateNewPassword,
} from "@/lib/auth";

// Pehli dafa setup: sirf tab jab admin password set na ho. ADMIN_PHONE
// match + naya password (min 8, confirm) -> hash DB mein -> seedha login.
// Ek dafa set ho jaye to ye route hamesha 409 deta hai.
export async function POST(req: Request) {
  if (!dbConfigured) return jsonError("DATABASE_URL set nahi hai. Vercel env check karein.", 503);
  if (!process.env.ADMIN_PHONE) return jsonError("ADMIN_PHONE env set nahi hai.", 503);
  const body = await req.json().catch(() => ({}));
  const phone = String(body.phone || "");
  const password = String(body.password || "");
  const confirm = String(body.confirmPassword || "");
  const ip = clientIp(req);

  if ((await recentFailedLogins(ip)) >= 5) {
    return jsonError("Bohat zyada ghalat try. 15 minute baad dobara try karein.", 429);
  }
  if (!adminPhoneMatches(phone)) {
    await audit("admin_login_failed", null, "setup: ghalat number", ip);
    return jsonError("Ye number admin number nahi hai.", 401);
  }
  const invalid = validateNewPassword(password, confirm);
  if (invalid) return jsonError(invalid, 400);

  let created: boolean;
  try {
    created = await setAdminPasswordFirstTime(password);
  } catch (err) {
    console.error("admin setup fail:", err);
    return jsonError("Database se masla hai, thodi dair baad dobara try karein.", 503);
  }
  if (!created) {
    return jsonError("Admin password pehle se set hai. Setup band hai — login karein.", 409);
  }
  await audit("admin_password_setup", null, "pehli dafa password set", ip);
  await setAdminSession();
  return Response.json({ ok: true });
}
