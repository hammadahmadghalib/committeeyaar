import { sql, type Row } from "@/lib/db";
import { cleanInt, cleanText, jsonError, newId } from "@/lib/auth";
import { addMonthsKey } from "@/lib/committee";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

// Qist likhein (partial bhi). Committee + member dono organizer ke honay chahiyein.
export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;

  const body = await req.json().catch(() => ({}));
  const committeeId = cleanText(body.committeeId, 60);
  const memberId = cleanText(body.memberId, 60);
  const monthIndex = cleanInt(body.monthIndex, 0, 99);
  const amount = cleanInt(body.amount, 0, 10_000_000);
  const date = cleanText(body.date, 10);
  const note = cleanText(body.note, 200);

  if (amount <= 0) return jsonError("Amount sahi likhein.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Date chunein.");

  const committeeRows = (await sql`
    SELECT start_month FROM committees
    WHERE id = ${committeeId} AND user_id = ${user.id} LIMIT 1`) as Row[];
  if (!committeeRows.length) return jsonError("Committee nahi mili.", 404);
  const memberRows = (await sql`
    SELECT id FROM members
    WHERE id = ${memberId} AND committee_id = ${committeeId} AND user_id = ${user.id}
    LIMIT 1`) as Row[];
  if (!memberRows.length) return jsonError("Member is committee mein nahi hai.", 404);

  const paymentId = newId();
  await sql`
    INSERT INTO payments (id, committee_id, member_id, user_id, month_index, month_key, amount, paid_at, note)
    VALUES (${paymentId}, ${committeeId}, ${memberId}, ${user.id}, ${monthIndex},
            ${addMonthsKey(String(committeeRows[0].start_month), monthIndex)},
            ${amount}, ${date}, ${note})`;
  return Response.json({ id: paymentId, data: await loadAppData(user.id) });
}
