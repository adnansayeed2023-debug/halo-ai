import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Schema = z.object({ conversationId: z.string().uuid(), enabled: z.boolean() });

/** Turn a read-only public link on or off for one of your own chats. */
export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return Response.json({ error: "Please sign in." }, { status: 401 });
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const admin = createAdminClient();
  const { data: conv } = await admin
    .from("conversations")
    .select("id, share_id")
    .eq("id", parsed.data.conversationId)
    .eq("user_id", s.userId)
    .maybeSingle();
  if (!conv) return Response.json({ error: "Chat not found." }, { status: 404 });

  const share_id = parsed.data.enabled ? conv.share_id ?? crypto.randomUUID() : null;
  const { error } = await admin.from("conversations").update({ share_id }).eq("id", conv.id);
  if (error) return Response.json({ error: "Could not update sharing." }, { status: 500 });
  return Response.json({ shareId: share_id });
}
