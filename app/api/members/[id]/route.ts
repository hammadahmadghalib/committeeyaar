import { sql, type Row } from "@/lib/db";
import { cleanText, jsonError } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 80);
  const phone = cleanText(body.phone, 20);
  if (!name) return jsonError("Member ka naam likhein.");

  const rows = (await sql`
    UPDATE members SET name = ${name}, whatsapp = ${phone}
    WHERE id = ${id} AND user_id = ${user.id} RETURNING committee_id`) as Row[];
  if (!rows.length) return jsonError("Member nahi mila.", 404);
  await sql`UPDATE committees SET is_demo = FALSE
            WHERE id = ${String(rows[0].committee_id)} AND user_id = ${user.id}`;
  return Response.json({ data: await loadAppData(user.id) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;

  const memberRows = (await sql`
    SELECT committee_id FROM members WHERE id = ${id} AND user_id = ${user.id} LIMIT 1`) as Row[];
  if (!memberRows.length) return jsonError("Member nahi mila.", 404);
  const committeeId = String(memberRows[0].committee_id);
  const countRows = (await sql`
    SELECT count(*)::int AS n FROM members
    WHERE committee_id = ${committeeId} AND user_id = ${user.id}`) as Row[];
  if (Number(countRows[0]?.n || 0) <= 2) {
    return jsonError("Committee mein kam se kam 2 members honay chahiyein.");
  }
  // Member ki payments FK cascade se delete ho jati hain.
  await sql`DELETE FROM members WHERE id = ${id} AND user_id = ${user.id}`;
  await sql`UPDATE committees SET is_demo = FALSE WHERE id = ${committeeId} AND user_id = ${user.id}`;
  return Response.json({ data: await loadAppData(user.id) });
}
