import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  if (!(await requireAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const admin = createAdminClient();

  const since = new Date(Date.now() - 13 * 86400_000);
  since.setUTCHours(0, 0, 0, 0);

  const [{ count: users }, { count: conversations }, { count: messages }, { data: logs }] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("conversations").select("id", { count: "exact", head: true }),
    admin.from("messages").select("id", { count: "exact", head: true }),
    admin
      .from("usage_logs")
      .select("user_id, model, input_tokens, output_tokens, created_at")
      .gte("created_at", since.toISOString())
      .limit(100000),
  ]);

  const days: { date: string; requests: number; tokens: number; users: number }[] = [];
  const byDay = new Map<string, { requests: number; tokens: number; users: Set<string> }>();
  for (let i = 0; i < 14; i++) {
    const d = new Date(since.getTime() + i * 86400_000).toISOString().slice(0, 10);
    byDay.set(d, { requests: 0, tokens: 0, users: new Set() });
  }
  const byModel: Record<string, { requests: number; input: number; output: number }> = {};
  for (const l of logs ?? []) {
    const d = byDay.get(l.created_at.slice(0, 10));
    if (d) {
      d.requests++;
      d.tokens += l.input_tokens + l.output_tokens;
      d.users.add(l.user_id);
    }
    const m = (byModel[l.model] ??= { requests: 0, input: 0, output: 0 });
    m.requests++;
    m.input += l.input_tokens;
    m.output += l.output_tokens;
  }
  for (const [date, v] of byDay) days.push({ date, requests: v.requests, tokens: v.tokens, users: v.users.size });

  return Response.json({ totals: { users, conversations, messages }, days, byModel });
}
