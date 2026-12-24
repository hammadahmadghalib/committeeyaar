import { sql, type Row } from "@/lib/db";
import { adminGate } from "@/lib/auth";

export async function GET() {
  const gate = await adminGate();
  if (gate) return gate;
  const logs = (await sql`
    SELECT action, user_id, detail, actor, ip, created_at
    FROM admin_actions ORDER BY created_at DESC LIMIT 100`) as Row[];
  return Response.json({ logs });
}
