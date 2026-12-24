import { sql, type Row } from "@/lib/db";
import { adminGate } from "@/lib/auth";

export async function GET() {
  const gate = await adminGate();
  if (gate) return gate;
  try {
    const counts = (await sql`
      SELECT
        count(*)::int AS total_organizers,
        COALESCE(SUM(CASE WHEN NOT blocked AND subscription_ends_at > now() THEN 1 ELSE 0 END),0)::int AS paid,
        COALESCE(SUM(CASE WHEN NOT blocked
          AND (subscription_ends_at IS NULL OR subscription_ends_at <= now())
          AND trial_ends_at > now() THEN 1 ELSE 0 END),0)::int AS active_trial,
        COALESCE(SUM(CASE WHEN NOT blocked
          AND trial_ends_at <= now()
          AND (subscription_ends_at IS NULL OR subscription_ends_at <= now()) THEN 1 ELSE 0 END),0)::int AS expired,
        COALESCE(SUM(CASE WHEN blocked THEN 1 ELSE 0 END),0)::int AS blocked,
        COALESCE(SUM(CASE WHEN created_at > now() - interval '7 days' THEN 1 ELSE 0 END),0)::int AS signups_week
      FROM users`) as Row[];
    const committees = (await sql`
      SELECT count(*)::int AS total,
             COALESCE(SUM(CASE WHEN NOT is_demo THEN 1 ELSE 0 END),0)::int AS real_total
      FROM committees`) as Row[];
    const expiring = (await sql`
      SELECT id, name, phone, trial_ends_at, subscription_ends_at,
             GREATEST(trial_ends_at, COALESCE(subscription_ends_at, trial_ends_at)) AS access_ends_at
      FROM users
      WHERE NOT blocked
        AND GREATEST(trial_ends_at, COALESCE(subscription_ends_at, trial_ends_at))
            BETWEEN now() AND now() + interval '3 days'
      ORDER BY access_ends_at ASC LIMIT 50`) as Row[];
    return Response.json({
      ...counts[0],
      total_committees: committees[0]?.total ?? 0,
      real_committees: committees[0]?.real_total ?? 0,
      expiring,
    });
  } catch (err) {
    console.error("overview fail:", err);
    return Response.json({ error: "Data load nahi hua. Database/tables check karein (main site ek dafa khulne se tables ban jati hain)." }, { status: 500 });
  }
}
