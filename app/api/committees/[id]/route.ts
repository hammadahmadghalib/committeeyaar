import { sql, type Row } from "@/lib/db";
import { cleanInt, cleanText, jsonError } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

async function ownCommittee(userId: string, id: string) {
  const rows = (await sql`
    SELECT * FROM committees WHERE id = ${id} AND user_id = ${userId} LIMIT 1`) as Row[];
  return rows[0] ?? null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;
  if (!(await ownCommittee(user.id, id))) return jsonError("Committee nahi mili.", 404);

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  const qist = cleanInt(body.qist, 0, 10_000_000);
  const startMonth = cleanText(body.startMonth, 7);
  if (!name) return jsonError("Naam khaali nahi ho sakta.");
  if (qist <= 0) return jsonError("Qist sahi likhein.");
  if (!/^\d{4}-\d{2}$/.test(startMonth)) return jsonError("Shuru ka month chunein.");

  await sql`
    UPDATE committees SET name = ${name}, monthly_amount = ${qist},
      start_month = ${startMonth}, is_demo = FALSE
    WHERE id = ${id} AND user_id = ${user.id}`;
  return Response.json({ data: await loadAppData(user.id) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;
  // Members/payments FK cascade se saath delete ho jate hain.
  const rows = (await sql`
    DELETE FROM committees WHERE id = ${id} AND user_id = ${user.id} RETURNING id`) as Row[];
  if (!rows.length) return jsonError("Committee nahi mili.", 404);
  return Response.json({ data: await loadAppData(user.id) });
}
