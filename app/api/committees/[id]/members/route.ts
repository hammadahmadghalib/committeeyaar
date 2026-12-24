import { sql, type Row } from "@/lib/db";
import { cleanText, jsonError, newId } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

// Naya member — baari schedule ke aakhir mein.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;

  const committee = (await sql`
    SELECT id FROM committees WHERE id = ${id} AND user_id = ${user.id} LIMIT 1`) as Row[];
  if (!committee.length) return jsonError("Committee nahi mili.", 404);

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 80);
  const phone = cleanText(body.phone, 20);
  if (!name) return jsonError("Member ka naam likhein.");

  const maxRows = (await sql`
    SELECT COALESCE(MAX(turn_order), -1)::int AS max_order, count(*)::int AS n
    FROM members WHERE committee_id = ${id} AND user_id = ${user.id}`) as Row[];
  if (Number(maxRows[0]?.n || 0) >= 100) return jsonError("Members 100 se zyada nahi ho sakte.");

  const memberId = newId();
  await sql`
    INSERT INTO members (id, committee_id, user_id, name, whatsapp, turn_order)
    VALUES (${memberId}, ${id}, ${user.id}, ${name}, ${phone},
            ${Number(maxRows[0]?.max_order ?? -1) + 1})`;
  await sql`UPDATE committees SET is_demo = FALSE WHERE id = ${id} AND user_id = ${user.id}`;
  return Response.json({ id: memberId, data: await loadAppData(user.id) });
}
