import { dbConfigured } from "@/lib/db";
import { getSessionUserId, jsonError } from "@/lib/auth";
import { dbGate, getUserById, publicUser } from "@/lib/server";

export async function GET() {
  if (!dbConfigured) return Response.json({ configured: false, user: null });
  const gate = await dbGate();
  if (gate) return gate;
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ configured: true, user: null });
  const user = await getUserById(userId);
  if (!user) return Response.json({ configured: true, user: null });
  if (user.blocked) return jsonError("Account band hai.", 403, { blocked: true });
  return Response.json({ configured: true, user: publicUser(user) });
}
