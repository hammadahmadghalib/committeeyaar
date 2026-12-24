import { getSql, sql } from "@/lib/db";
import { cleanInt, cleanText, jsonError, newId } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

// Nayi committee + members (baari tarteeb = members ki tarteeb)
export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  const qist = cleanInt(body.qist, 0, 10_000_000);
  const startMonth = cleanText(body.startMonth, 7);
  const rawMembers = Array.isArray(body.members) ? body.members.slice(0, 100) : [];

  if (!name) return jsonError("Committee ka naam likhein.");
  if (qist <= 0) return jsonError("Monthly qist sahi likhein.");
  if (!/^\d{4}-\d{2}$/.test(startMonth)) return jsonError("Shuru ka month chunein.");
  if (rawMembers.length < 2) return jsonError("Kam se kam 2 members honay chahiyein.");

  const committeeId = newId();
  const queries = [
    getSql()`INSERT INTO committees (id, user_id, name, monthly_amount, start_month, is_demo)
             VALUES (${committeeId}, ${user.id}, ${name}, ${qist}, ${startMonth}, FALSE)`,
    ...rawMembers.map((m: Record<string, unknown>, i: number) =>
      getSql()`INSERT INTO members (id, committee_id, user_id, name, whatsapp, turn_order)
               VALUES (${newId()}, ${committeeId}, ${user.id},
                       ${cleanText(m.name, 80) || `Member ${i + 1}`},
                       ${cleanText(m.phone, 20)}, ${i})`
    ),
  ];
  await getSql().transaction(queries);
  void sql;
  return Response.json({ id: committeeId, data: await loadAppData(user.id) });
}
