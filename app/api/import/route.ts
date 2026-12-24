import { getSql } from "@/lib/db";
import { cleanInt, cleanText, jsonError, newId } from "@/lib/auth";
import { addMonthsKey, isValidAppData } from "@/lib/committee";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

// Backup JSON load karein: maujooda hisaab backup walay se badal jata hai.
// IDs naye bante hain, sab kuch isi organizer ke account mein rehta hai.
export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;

  const body = await req.json().catch(() => ({}));
  const incoming = body.data;
  if (!isValidAppData(incoming)) return jsonError("Ye file CommitteeYaar backup nahi lagti.");
  if (incoming.committees.length > 50) return jsonError("Backup mein committees bohat zyada hain.");
  if (incoming.payments.length > 5000) return jsonError("Backup mein entries bohat zyada hain.");

  const queries = [getSql()`DELETE FROM committees WHERE user_id = ${user.id}`];
  for (const c of incoming.committees) {
    const committeeId = newId();
    const startMonth = /^\d{4}-\d{2}$/.test(c.startMonth) ? c.startMonth : "2026-01";
    queries.push(
      getSql()`INSERT INTO committees (id, user_id, name, monthly_amount, start_month, is_demo)
               VALUES (${committeeId}, ${user.id}, ${cleanText(c.name, 100) || "Committee"},
                       ${cleanInt(c.qist, 1, 10_000_000)}, ${startMonth}, ${Boolean(c.isDemo)})`
    );
    const orderedIds = Array.isArray(c.payoutOrder) && c.payoutOrder.length
      ? c.payoutOrder
      : c.members.map((m) => m.id);
    const memberIdMap = new Map<string, string>();
    const members = [...c.members].sort(
      (a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id)
    ).slice(0, 100);
    members.forEach((m, i) => {
      const memberId = newId();
      memberIdMap.set(m.id, memberId);
      queries.push(
        getSql()`INSERT INTO members (id, committee_id, user_id, name, whatsapp, turn_order)
                 VALUES (${memberId}, ${committeeId}, ${user.id},
                         ${cleanText(m.name, 80) || `Member ${i + 1}`},
                         ${cleanText(m.phone, 20)}, ${i})`
      );
    });
    for (const p of incoming.payments.filter((x) => x.committeeId === c.id)) {
      const memberId = memberIdMap.get(p.memberId);
      if (!memberId) continue;
      const monthIndex = cleanInt(p.monthIndex, 0, 99);
      queries.push(
        getSql()`INSERT INTO payments (id, committee_id, member_id, user_id, month_index, month_key, amount, paid_at, note)
                 VALUES (${newId()}, ${committeeId}, ${memberId}, ${user.id}, ${monthIndex},
                         ${addMonthsKey(startMonth, monthIndex)},
                         ${cleanInt(p.amount, 0, 10_000_000)},
                         ${/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : "2026-01-01"},
                         ${cleanText(p.note, 200)})`
      );
    }
  }
  await getSql().transaction(queries);
  return Response.json({ data: await loadAppData(user.id) });
}
