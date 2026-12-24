import {
  BLOCKED_MESSAGE, clientIp, jsonError, normalizePhone, setSession, verifyPassword,
} from "@/lib/auth";
import {
  dbGate, getUserByPhone, loadAppData, loginLocked, publicUser, recordLoginAttempt,
} from "@/lib/server";

export async function POST(req: Request) {
  const gate = await dbGate();
  if (gate) return gate;
  const body = await req.json().catch(() => ({}));
  const phone = normalizePhone(String(body.phone || ""));
  const password = String(body.password || "");
  const ip = clientIp(req);

  try {
    if (await loginLocked(phone, ip)) {
      return jsonError("Bohat zyada ghalat try ho gayi hain. 15 minute baad dobara try karein.", 429);
    }
    const user = await getUserByPhone(phone);
    if (!user || !verifyPassword(password, user.password_hash)) {
      await recordLoginAttempt(phone, ip, false);
      return jsonError("Number ya password ghalat hai. Dobara check karein.", 401);
    }
    if (user.blocked) {
      await recordLoginAttempt(phone, ip, false);
      return jsonError(BLOCKED_MESSAGE, 403, { blocked: true });
    }
    await recordLoginAttempt(phone, ip, true);
    await setSession(user.id);
    return Response.json({ user: publicUser(user), data: await loadAppData(user.id) });
  } catch (err) {
    console.error("login fail:", err);
    return jsonError("Login nahi ho saka. Thori dair mein dobara try karein.", 500);
  }
}
