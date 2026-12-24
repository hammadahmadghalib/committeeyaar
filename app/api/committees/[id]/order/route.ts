import { getSql, sql, type Row } from "@/lib/db";
import { jsonError } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

// Baari tarteeb badlein: member ids nayi tarteeb mein bhejein.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;

  const body = await req.json().catch(() => ({}));
  const order: string[] = Array.isArray(body.order) ? body.order.map(String).slice(0, 100) : [];
  const memberRows = (await sql`
    SELECT id FROM members WHERE committee_id = ${id} AND user_id = ${user.id}`) as Row[];
  const validIds = new Set(memberRows.map((r) => String(r.id)));
  if (!validIds.size) return jsonError("Committee nahi mili.", 404);
  if (order.length !== validIds.size || order.some((mid) => !validIds.has(mid))) {
    return jsonError("Baari tarteeb sahi nahi bheji gayi.");
  }

  await getSql().transaction([
    ...order.map((memberId, i) =>
      getSql()`UPDATE members SET turn_order = ${i}
               WHERE id = ${memberId} AND committee_id = ${id} AND user_id = ${user.id}`),
    getSql()`UPDATE committees SET is_demo = FALSE WHERE id = ${id} AND user_id = ${user.id}`,
  ]);
  return Response.json({ data: await loadAppData(user.id) });
}
