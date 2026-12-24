import { sql, type Row } from "@/lib/db";
import { cleanText, jsonError } from "@/lib/auth";
import { loadAppData, requireUser, seedDemoForUser, writeGate } from "@/lib/server";

// Demo committees: delete karein, ya (agar demo na ho) dobara banayein.
export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;

  const body = await req.json().catch(() => ({}));
  const action = cleanText(body.action, 20);
  if (action === "delete") {
    await sql`DELETE FROM committees WHERE user_id = ${user.id} AND is_demo = TRUE`;
    return Response.json({ data: await loadAppData(user.id) });
  }
  if (action === "seed") {
    const rows = (await sql`
      SELECT count(*)::int AS n FROM committees
      WHERE user_id = ${user.id} AND is_demo = TRUE`) as Row[];
    if (Number(rows[0]?.n || 0) === 0) await seedDemoForUser(user.id);
    return Response.json({ data: await loadAppData(user.id) });
  }
  return jsonError("Action samajh nahi aaya.");
}
