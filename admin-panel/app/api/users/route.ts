import { sql, type Row } from "@/lib/db";
import { adminGate, cleanText } from "@/lib/auth";

export async function GET(req: Request) {
  const gate = await adminGate();
  if (gate) return gate;
  const q = cleanText(new URL(req.url).searchParams.get("q"), 80);
  const like = `%${q}%`;
  const users = (await sql`
    SELECT u.id, u.name, u.phone, u.trial_ends_at, u.subscription_ends_at,
           u.blocked, u.created_at,
           GREATEST(u.trial_ends_at, COALESCE(u.subscription_ends_at, u.trial_ends_at)) AS access_ends_at,
           COALESCE(c.committees, 0)::int AS committees,
           COALESCE(m.members, 0)::int AS members
    FROM users u
    LEFT JOIN (
      SELECT user_id, count(*) AS committees FROM committees
      WHERE NOT is_demo GROUP BY user_id
    ) c ON c.user_id = u.id
    LEFT JOIN (
      SELECT user_id, count(*) AS members FROM members GROUP BY user_id
    ) m ON m.user_id = u.id
    WHERE ${q} = '' OR u.name ILIKE ${like} OR u.phone ILIKE ${like}
    ORDER BY u.created_at DESC LIMIT 200`) as Row[];
  return Response.json({ users });
}
