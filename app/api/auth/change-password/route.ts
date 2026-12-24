import { sql } from "@/lib/db";
import { hashPassword, jsonError, verifyPassword } from "@/lib/auth";
import { requireUser } from "@/lib/server";

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const body = await req.json().catch(() => ({}));
  const current = String(body.currentPassword || "");
  const next = String(body.newPassword || "");
  if (!verifyPassword(current, user.password_hash)) {
    return jsonError("Purana password ghalat hai.", 401);
  }
  if (next.length < 6) return jsonError("Naya password kam se kam 6 harf/number ka rakhein.");
  await sql`UPDATE users SET password_hash = ${hashPassword(next)}, updated_at = now() WHERE id = ${user.id}`;
  return Response.json({ ok: true, message: "Password badal gaya." });
}
