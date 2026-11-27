import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { checkLimits, getSetting } from "@/lib/limits";
import { buildSystemPrompt } from "@/lib/prompts";
import { MODES } from "@/lib/modes";
import type { Attachment, StreamEvent } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const AttachmentSchema = z.object({
  path: z.string().min(3).max(500),
  name: z.string().min(1).max(255),
  type: z.string().max(120),
  size: z.number().int().nonnegative().max(10 * 1024 * 1024),
});

const BodySchema = z.object({
  action: z.enum(["send", "regenerate", "edit"]),
  conversationId: z.string().uuid().optional(),
  content: z.string().max(30000).optional(),
  attachments: z.array(AttachmentSchema).max(5).optional(),
  editMessageId: z.string().uuid().optional(),
  mode: z.string().max(30).optional(),
  model: z.string().max(80).optional(),
  webSearch: z.boolean().optional(),
  deepThink: z.boolean().optional(),
});

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const TEXT_EXT = /\.(txt|md|csv|json|xml|html|css|js|ts|tsx|jsx|py|java|c|cpp|log|yaml|yml)$/i;
const MAX_HISTORY = 40;
const FILE_CONTEXT_MESSAGES = 6; // only re-send file bytes for the most recent messages

function jsonError(error: string, status: number) {
  return new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return jsonError("Server is missing ANTHROPIC_API_KEY.", 500);

  const session = await getSession();
  if (!session) return jsonError("Please sign in.", 401);
  const { userId, profile } = session;

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return jsonError("Invalid request.", 400);
  }

  const admin = createAdminClient();

  const limit = await checkLimits(admin, profile);
  if (!limit.ok) return jsonError(limit.error, 429);

  // ---- model selection (must be enabled and allowed for the plan) ----
  const { data: models } = await admin.from("ai_models").select("*").eq("enabled", true).order("sort_order");
  if (!models?.length) return jsonError("No AI models are enabled. Ask the admin.", 503);
  const allowed = models.filter((m) => m.plan_required === "free" || profile.plan === "pro" || profile.role === "admin");
  const model =
    allowed.find((m) => m.id === body.model) ?? allowed.find((m) => m.is_default) ?? allowed[0];
  if (!model) return jsonError("No model available for your plan.", 403);

  const mode = MODES.some((m) => m.id === body.mode) ? body.mode! : "chat";

  // ---- attachments must live in the user's own folder ----
  const attachments: Attachment[] = (body.attachments ?? []).filter((a) => a.path.startsWith(`${userId}/`));

  // ---- conversation ----
  let conversationId = body.conversationId;
  let isNew = false;
  if (conversationId) {
    const { data: conv } = await admin
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!conv) return jsonError("Conversation not found.", 404);
  } else {
    if (body.action !== "send") return jsonError("Conversation required.", 400);
    const { data: conv, error } = await admin
      .from("conversations")
      .insert({ user_id: userId, title: "New chat", mode, model: model.id })
      .select("id")
      .single();
    if (error || !conv) return jsonError("Could not create conversation.", 500);
    conversationId = conv.id;
    isNew = true;
  }

  // ---- apply the action ----
  let userMessageId = "";
  if (body.action === "send") {
    const content = (body.content ?? "").trim();
    if (!content && attachments.length === 0) return jsonError("Message is empty.", 400);
    const { data: msg, error } = await admin
      .from("messages")
      .insert({ conversation_id: conversationId, user_id: userId, role: "user", content, attachments })
      .select("id")
      .single();
    if (error || !msg) return jsonError("Could not save message.", 500);
    userMessageId = msg.id;
  } else if (body.action === "edit") {
    const content = (body.content ?? "").trim();
    if (!body.editMessageId || !content) return jsonError("Nothing to edit.", 400);
    const { data: target } = await admin
      .from("messages")
      .select("id, created_at, role")
      .eq("id", body.editMessageId)
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!target || target.role !== "user") return jsonError("Message not found.", 404);
    await admin.from("messages").update({ content }).eq("id", target.id);
    await admin.from("messages").delete().eq("conversation_id", conversationId).gt("created_at", target.created_at);
    userMessageId = target.id;
  } else {
    // regenerate: drop assistant replies after the last user message
    const { data: lastUser } = await admin
      .from("messages")
      .select("id, created_at")
      .eq("conversation_id", conversationId)
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!lastUser) return jsonError("Nothing to regenerate.", 400);
    await admin.from("messages").delete().eq("conversation_id", conversationId).gt("created_at", lastUser.created_at);
    userMessageId = lastUser.id;
  }

  // ---- load history ----
  const { data: historyDesc } = await admin
    .from("messages")
    .select("id, role, content, attachments")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(MAX_HISTORY);
  const history = (historyDesc ?? []).reverse();
  while (history.length && history[0].role !== "user") history.shift(); // API requires user first

  const claudeMessages: Anthropic.MessageParam[] = [];
  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    const recent = i >= history.length - FILE_CONTEXT_MESSAGES;
    if (m.role === "assistant") {
      claudeMessages.push({ role: "assistant", content: m.content || "(empty)" });
      continue;
    }
    const blocks: Anthropic.ContentBlockParam[] = [];
    for (const a of (m.attachments ?? []) as Attachment[]) {
      if (!recent) {
        blocks.push({ type: "text", text: `[Earlier attached file: ${a.name}]` });
        continue;
      }
      const block = await fileToBlock(admin, a);
      if (block) blocks.push(block);
    }
    blocks.push({ type: "text", text: m.content || "Please look at the attached file(s)." });
    claudeMessages.push({ role: "user", content: blocks });
  }

  const adminExtra = await getSetting<string>(admin, "system_prompt_extra", "");
  const webSearch = body.webSearch ?? false;
  const deepThink = body.deepThink ?? false;
  const system = buildSystemPrompt({
    mode,
    customInstructions: profile.custom_instructions,
    userName: profile.full_name,
    adminExtra,
    webSearch,
  });

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const encoder = new TextEncoder();
  const firstUserText = history.find((m) => m.role === "user")?.content ?? "";

  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: StreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      send({ type: "meta", conversationId: conversationId!, userMessageId });

      let fullText = "";
      let thinkingText = "";
      let inputTokens = 0;
      let outputTokens = 0;
      const sources = new Map<string, string>();

      const titlePromise = isNew ? makeTitle(anthropic, firstUserText) : Promise.resolve(undefined);

      try {
        const s = anthropic.messages.stream(
          {
            model: model.id,
            max_tokens: deepThink ? 32000 : 8192,
            ...(deepThink ? { thinking: { type: "adaptive", display: "summarized" } as Anthropic.ThinkingConfigAdaptive } : {}),
            system,
            messages: claudeMessages,
            ...(webSearch
              ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 5 } as Anthropic.WebSearchTool20250305] }
              : {}),
          },
          { signal: req.signal }
        );

        for await (const ev of s) {
          if (ev.type === "content_block_start") {
            if (ev.content_block.type === "server_tool_use") send({ type: "status", text: "Searching the web…" });
            if (ev.content_block.type === "thinking") send({ type: "status", text: "Thinking…" });
          } else if (ev.type === "content_block_delta") {
            if (ev.delta.type === "thinking_delta") {
              thinkingText += ev.delta.thinking;
              send({ type: "thinking", text: ev.delta.thinking });
            } else if (ev.delta.type === "text_delta") {
              fullText += ev.delta.text;
              send({ type: "text", text: ev.delta.text });
            } else if (ev.delta.type === "citations_delta") {
              const c = ev.delta.citation as { type: string; url?: string; title?: string };
              if (c.type === "web_search_result_location" && c.url) sources.set(c.url, c.title || c.url);
            }
          }
        }

        const final = await s.finalMessage();
        inputTokens = final.usage.input_tokens;
        outputTokens = final.usage.output_tokens;

        if (sources.size) {
          const list = [...sources.entries()].slice(0, 8).map(([url, title]) => `- [${title.replace(/[\[\]]/g, "")}](${url})`);
          const extra = `\n\n**Sources**\n${list.join("\n")}`;
          fullText += extra;
          send({ type: "text", text: extra });
        }
        if (final.stop_reason === "refusal" && !fullText) {
          fullText = "I can't help with that request.";
          send({ type: "text", text: fullText });
        }
      } catch (err) {
        const aborted = req.signal.aborted;
        if (!aborted) {
          console.error("Claude stream error", err);
          const msg =
            err instanceof Anthropic.APIError
              ? err.status === 429
                ? "The AI service is busy. Please try again in a moment."
                : `AI service error (${err.status ?? "unknown"}).`
              : "Something went wrong while generating the answer.";
          send({ type: "error", error: msg });
        }
        if (!fullText) {
          controller.close();
          return;
        }
      }

      // ---- persist ----
      const { data: saved } = await admin
        .from("messages")
        .insert({ conversation_id: conversationId, user_id: userId, role: "assistant", content: fullText, thinking: thinkingText || null, model: model.id })
        .select("id")
        .single();

      await admin.from("usage_logs").insert({
        user_id: userId,
        conversation_id: conversationId,
        model: model.id,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
      });

      const title = await titlePromise;
      await admin
        .from("conversations")
        .update({ updated_at: new Date().toISOString(), model: model.id, mode, ...(title ? { title } : {}) })
        .eq("id", conversationId);

      try {
        send({ type: "done", messageId: saved?.id ?? "", title });
        controller.close();
      } catch {
        // client disconnected
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function fileToBlock(
  admin: ReturnType<typeof createAdminClient>,
  a: Attachment
): Promise<Anthropic.ContentBlockParam | null> {
  const { data, error } = await admin.storage.from("attachments").download(a.path);
  if (error || !data) return { type: "text", text: `[Could not load file: ${a.name}]` };
  const buf = Buffer.from(await data.arrayBuffer());

  if (IMAGE_TYPES.includes(a.type)) {
    return {
      type: "image",
      source: { type: "base64", media_type: a.type as "image/png", data: buf.toString("base64") },
    };
  }
  if (a.type === "application/pdf") {
    return {
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") },
      title: a.name,
    };
  }
  if (a.type.startsWith("text/") || a.type === "application/json" || TEXT_EXT.test(a.name)) {
    const text = buf.toString("utf8").slice(0, 200_000);
    return { type: "text", text: `<file name="${a.name.replace(/"/g, "")}">\n${text}\n</file>` };
  }
  return { type: "text", text: `[Unsupported file type: ${a.name}]` };
}

async function makeTitle(anthropic: Anthropic, firstMessage: string): Promise<string | undefined> {
  if (!firstMessage.trim()) return "File analysis";
  try {
    const r = await anthropic.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 30,
      system:
        "Write a short title (max 6 words) for a chat that starts with the user's message. Use the same language as the message. Reply with the title only, no quotes or punctuation at the end.",
      messages: [{ role: "user", content: firstMessage.slice(0, 1500) }],
    });
    const t = r.content.find((b) => b.type === "text");
    return t && t.type === "text" ? t.text.trim().replace(/^["']|["']$/g, "").slice(0, 80) : undefined;
  } catch {
    return firstMessage.slice(0, 50);
  }
}
