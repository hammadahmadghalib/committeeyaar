import { sql, type Row } from "@/lib/db";
import { jsonError } from "@/lib/auth";
import { loadAppData, requireUser, writeGate } from "@/lib/server";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const gate = writeGate(user);
  if (gate) return gate;
  const { id } = await params;
  const rows = (await sql`
    DELETE FROM payments WHERE id = ${id} AND user_id = ${user.id} RETURNING id`) as Row[];
  if (!rows.length) return jsonError("Payment entry nahi mili.", 404);
  return Response.json({ data: await loadAppData(user.id) });
}
