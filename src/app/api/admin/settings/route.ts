import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getSetting } from "@/lib/limits";

export const runtime = "nodejs";

export async function GET() {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = createAdminClient();
  return Response.json({
    plan_limits: await getSetting(admin, "plan_limits", { free: 40, pro: 400 }),
    rate_per_minute: Number(await getSetting(admin, "rate_per_minute", 8)),
    system_prompt_extra: await getSetting(admin, "system_prompt_extra", ""),
  });
}

const Schema = z.object({
  plan_limits: z.object({ free: z.number().int().min(0).max(100000), pro: z.number().int().min(0).max(100000) }).optional(),
  rate_per_minute: z.number().int().min(1).max(600).optional(),
  system_prompt_extra: z.string().max(8000).optional(),
});

export async function PATCH(req: Request) {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid settings" }, { status: 400 });
  const admin = createAdminClient();
  const rows = Object.entries(parsed.data).map(([key, value]) => ({ key, value, updated_at: new Date().toISOString() }));
  if (rows.length) {
    const { error } = await admin.from("app_settings").upsert(rows);
    if (error) return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}
