import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/config";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Markdown } from "@/components/chat/Markdown";

export const dynamic = "force-dynamic";

async function load(shareId: string) {
  if (!isConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY || !/^[0-9a-f-]{36}$/i.test(shareId)) return null;
  const admin = createAdminClient();
  const { data: conv } = await admin.from("conversations").select("id, title, updated_at").eq("share_id", shareId).maybeSingle();
  if (!conv) return null;
  const { data: messages } = await admin
    .from("messages")
    .select("id, role, content, attachments")
    .eq("conversation_id", conv.id)
    .order("created_at", { ascending: true });
  return { conv, messages: messages ?? [] };
}

export async function generateMetadata({ params }: { params: Promise<{ shareId: string }> }) {
  const data = await load((await params).shareId);
  return { title: data ? `${data.conv.title} · Halo AI` : "Shared chat · Halo AI", robots: { index: false } };
}

export default async function SharedChat({ params }: { params: Promise<{ shareId: string }> }) {
  const data = await load((await params).shareId);
  if (!data) notFound();

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold"><Logo size={26} /> Halo</Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href="/login?signup=1" className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-gold-300">Try Halo</Link>
          </div>
        </div>
      </header>
      <article className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">{data.conv.title}</h1>
        <p className="mt-2 text-sm text-zinc-500">Shared chat, last updated {new Date(data.conv.updated_at).toLocaleDateString()}</p>
        <div className="mt-8 space-y-7">
          {data.messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex flex-col items-end gap-1">
                {(m.attachments?.length ?? 0) > 0 && (
                  <div className="text-xs text-zinc-500">{m.attachments.length} file(s) attached</div>
                )}
                <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-halo-600 px-4 py-2.5 text-white">{m.content}</div>
              </div>
            ) : (
              <div key={m.id} className="flex gap-3">
                <div className="mt-0.5 shrink-0"><Logo size={28} /></div>
                <div className="min-w-0 flex-1"><Markdown content={m.content} /></div>
              </div>
            )
          )}
        </div>
      </article>
    </main>
  );
}
