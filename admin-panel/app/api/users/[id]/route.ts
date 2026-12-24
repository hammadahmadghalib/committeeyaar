import { sql, type Row } from "@/lib/db";
import { adminGate, audit, cleanText, clientIp, jsonError } from "@/lib/auth";

async function getUser(id: string) {
  const rows = (await sql`
    SELECT id, name, phone, trial_ends_at, subscription_ends_at, blocked, created_at,
           GREATEST(trial_ends_at, COALESCE(subscription_ends_at, trial_ends_at)) AS access_ends_at
    FROM users WHERE id = ${id} LIMIT 1`) as Row[];
  return rows[0] ?? null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await adminGate();
  if (gate) return gate;
  const { id } = await params;
  const user = await getUser(id);
  if (!user) return jsonError("Organizer nahi mila.", 404);
  const committees = (await sql`
    SELECT c.id, c.name, c.monthly_amount, c.start_month, c.is_demo, c.created_at,
           COALESCE(m.members, 0)::int AS members,
           COALESCE(p.collected, 0)::int AS collected
    FROM committees c
    LEFT JOIN (
      SELECT committee_id, count(*) AS members FROM members GROUP BY committee_id
    ) m ON m.committee_id = c.id
    LEFT JOIN (
      SELECT committee_id, SUM(amount) AS collected FROM payments GROUP BY committee_id
    ) p ON p.committee_id = c.id
    WHERE c.user_id = ${id} ORDER BY c.created_at DESC`) as Row[];
  return Response.json({ user, committees });
}

// Actions: renew30 (Rs.499 mila, +30 din), trial7 (+7 din), block, unblock
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await adminGate();
  if (gate) return gate;
  const { id } = await params;
  const user = await getUser(id);
  if (!user) return jsonError("Organizer nahi mila.", 404);
  const body = await req.json().catch(() => ({}));
  const action = cleanText(body.action, 20);
  const ip = clientIp(req);

  if (action === "renew30") {
    // Jo date baad mein hai (trial ya subscription) wahan se +30 din;
    // expire ho chuka ho to aaj se +30 din.
    await sql`
      UPDATE users SET
        subscription_ends_at =
          GREATEST(now(), trial_ends_at, COALESCE(subscription_ends_at, trial_ends_at))
          + interval '30 days',
        blocked = FALSE, updated_at = now()
      WHERE id = ${id}`;
  } else if (action === "trial7") {
    await sql`
      UPDATE users SET
        trial_ends_at = GREATEST(now(), trial_ends_at) + interval '7 days',
        updated_at = now()
      WHERE id = ${id}`;
  } else if (action === "block") {
    await sql`UPDATE users SET blocked = TRUE, updated_at = now() WHERE id = ${id}`;
  } else if (action === "unblock") {
    await sql`UPDATE users SET blocked = FALSE, updated_at = now() WHERE id = ${id}`;
  } else {
    return jsonError("Action samajh nahi aaya.");
  }
  await audit(action, id, `${user.name} (${user.phone})`, ip);
  return Response.json({ ok: true, user: await getUser(id) });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await adminGate();
  if (gate) return gate;
  const { id } = await params;
  const user = await getUser(id);
  if (!user) return jsonError("Organizer nahi mila.", 404);
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== true) return jsonError("Delete confirm nahi kiya gaya.");
  await audit("delete_user", id, `${user.name} (${user.phone})`, clientIp(req));
  // Committees/members/payments FK cascade se saath delete.
  await sql`DELETE FROM users WHERE id = ${id}`;
  return Response.json({ ok: true });
}
