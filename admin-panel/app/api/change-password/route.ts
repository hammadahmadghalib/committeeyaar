import {
  adminGate, audit, clientIp, getAdminPasswordHash, jsonError,
  recentFailedLogins, setAdminSession, updateAdminPassword,
  validateNewPassword, verifyPassword,
} from "@/lib/auth";

// Login ke baad password badalna: purana password lazmi.
export async function POST(req: Request) {
  const gate = await adminGate();
  if (gate) return gate;
  const body = await req.json().catch(() => ({}));
  const current = String(body.currentPassword || "");
  const password = String(body.password || "");
  const confirm = String(body.confirmPassword || "");
  const ip = clientIp(req);

  if ((await recentFailedLogins(ip)) >= 5) {
    return jsonError("Bohat zyada ghalat try. 15 minute baad dobara try karein.", 429);
  }
  const stored = await getAdminPasswordHash().catch(() => null);
  if (!stored || !verifyPassword(current, stored)) {
    await audit("admin_login_failed", null, "change-password: purana password ghalat", ip);
    return jsonError("Purana password ghalat hai.", 401);
  }
  const invalid = validateNewPassword(password, confirm);
  if (invalid) return jsonError(invalid, 400);

  await updateAdminPassword(password);
  await audit("admin_password_changed", null, "", ip);
  await setAdminSession(); // session fresh 12 ghantay
  return Response.json({ ok: true });
}
