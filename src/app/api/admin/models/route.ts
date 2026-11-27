import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ModelSchema = z.object({
  id: z.string().min(3).max(80).regex(/^[a-z0-9.\-]+$/),
  label: z.string().min(1).max(60),
  description: z.string().max(200).default(""),
  enabled: z.boolean().default(true),
  is_default: z.boolean().default(false),
  plan_required: z.enum(["free", "pro"]).default("free"),
  sort_order: z.number().int().min(0).max(1000).default(0),
});

export async function GET() {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const { data } = await createAdminClient().from("ai_models").select("*").order("sort_order");
  return Response.json({ models: data ?? [] });
}

/** Create or update a model. */
export async function POST(req: Request) {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const parsed = ModelSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid model data" }, { status: 400 });
  const admin = createAdminClient();
  if (parsed.data.is_default) await admin.from("ai_models").update({ is_default: false }).neq("id", parsed.data.id);
  const { error } = await admin.from("ai_models").upsert(parsed.data);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "Missing id" }, { status: 400 });
  const { error } = await createAdminClient().from("ai_models").delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
