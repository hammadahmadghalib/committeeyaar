import { dbConfigured } from "@/lib/db";
import { isAdmin, isAdminPasswordSet } from "@/lib/auth";

export async function GET() {
  let needsSetup = false;
  if (dbConfigured && process.env.ADMIN_PHONE) {
    try {
      needsSetup = !(await isAdminPasswordSet());
    } catch {
      needsSetup = false; // DB masla ho to login screen hi dikhayein
    }
  }
  return Response.json({
    admin: await isAdmin(),
    configured: dbConfigured,
    phoneConfigured: Boolean(process.env.ADMIN_PHONE),
    needsSetup,
  });
}
