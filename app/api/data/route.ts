import { loadAppData, publicUser, requireUser } from "@/lib/server";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  return Response.json({ user: publicUser(user), data: await loadAppData(user.id) });
}
