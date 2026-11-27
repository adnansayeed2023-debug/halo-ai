import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { dailyLimitFor } from "@/lib/limits";

export const runtime = "nodejs";

/** Profile, usage today and the models this user may pick. */
export async function GET() {
  const s = await getSession();
  if (!s) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const [{ count }, limit, { data: models }] = await Promise.all([
    admin
      .from("usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", s.userId)
      .gte("created_at", dayStart.toISOString()),
    dailyLimitFor(admin, s.profile),
    admin.from("ai_models").select("*").eq("enabled", true).order("sort_order"),
  ]);

  const canPro = s.profile.plan === "pro" || s.profile.role === "admin";
  return Response.json({
    profile: s.profile,
    usage: { used: count ?? 0, limit },
    models: (models ?? []).map((m) => ({ ...m, locked: m.plan_required === "pro" && !canPro })),
  });
}
