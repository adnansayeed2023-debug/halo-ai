import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = createAdminClient();
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";

  let query = admin.from("profiles").select("*").order("created_at", { ascending: false }).limit(200);
  if (q) query = query.or(`email.ilike.%${q.replace(/[%,()]/g, "")}%,full_name.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data: users, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // today's usage per user
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { data: logs } = await admin
    .from("usage_logs")
    .select("user_id")
    .gte("created_at", dayStart.toISOString())
    .limit(50000);
  const today: Record<string, number> = {};
  for (const l of logs ?? []) today[l.user_id] = (today[l.user_id] ?? 0) + 1;

  return Response.json({ users: (users ?? []).map((u) => ({ ...u, today: today[u.id] ?? 0 })) });
}

const PatchSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "admin"]).optional(),
  plan: z.enum(["free", "pro"]).optional(),
  banned: z.boolean().optional(),
  daily_limit: z.number().int().min(0).max(100000).nullable().optional(),
});

export async function PATCH(req: Request) {
  const s = await requireAdmin();
  if (!s) return Response.json({ error: "Forbidden" }, { status: 403 });
  const parsed = PatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid input" }, { status: 400 });
  const { id, ...changes } = parsed.data;
  if (id === s.userId && (changes.role === "user" || changes.banned)) {
    return Response.json({ error: "You can't demote or ban yourself." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin.from("profiles").update(changes).eq("id", id).select("*").single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ user: data });
}
