"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download, Link2, Lock, PanelLeftOpen, Share2, SquarePen, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MODES, getMode } from "@/lib/modes";
import { Sidebar } from "./Sidebar";
import { Composer } from "./Composer";
import { MessageItem, type UiMessage } from "./MessageItem";
import { HaloRing } from "../Logo";
import type { AiModel, Attachment, Conversation, Profile, StreamEvent } from "@/lib/types";

type ModelOpt = AiModel & { locked: boolean };

export default function ChatApp({ initialId }: { initialId: string | null }) {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [models, setModels] = useState<ModelOpt[]>([]);
  const [model, setModel] = useState<string>("");
  const [modelMenu, setModelMenu] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialId);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("chat");
  const [webSearch, setWebSearch] = useState(false);
  const [deepThink, setDeepThink] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [banner, setBanner] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  // ---------- initial load ----------
  const loadMe = useCallback(async () => {
    const r = await fetch("/api/me");
    if (!r.ok) return;
    const j = await r.json();
    setProfile(j.profile);
    setUsage(j.usage);
    setModels(j.models);
    setModel((cur) => cur || j.models.find((m: ModelOpt) => m.is_default && !m.locked)?.id || j.models.find((m: ModelOpt) => !m.locked)?.id || "");
  }, []);

  const loadConversations = useCallback(async () => {
    const { data } = await supabase
      .from("conversations")
      .select("id,title,mode,model,pinned,share_id,updated_at")
      .order("updated_at", { ascending: false })
      .limit(300);
    setConversations((data as Conversation[]) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    setLoadingMsgs(true);
    const { data, error } = await supabase
      .from("messages")
      .select("id,role,content,attachments,thinking,created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    setLoadingMsgs(false);
    if (error) { setBanner("Could not load this chat."); return; }
    setMessages((data ?? []).map((m) => ({ id: m.id, role: m.role, content: m.content, attachments: m.attachments ?? [], thinking: m.thinking ?? undefined })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadMe();
    loadConversations();
    if (initialId) loadMessages(initialId);
    setSidebarOpen(window.innerWidth >= 1024);
    setWebSearch(localStorage.getItem("halo-web") === "1");
    setDeepThink(localStorage.getItem("halo-think") === "1");
  }, [initialId, loadMe, loadConversations, loadMessages]);

  useEffect(() => localStorage.setItem("halo-web", webSearch ? "1" : "0"), [webSearch]);
  useEffect(() => localStorage.setItem("halo-think", deepThink ? "1" : "0"), [deepThink]);

  // when opening an existing chat, adopt its mode
  useEffect(() => {
    const c = conversations.find((x) => x.id === activeId);
    if (c && !busy) setMode(c.mode || "chat");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, conversations.length]);

  // back/forward navigation
  useEffect(() => {
    const onPop = () => {
      const id = window.location.pathname.split("/")[2] || null;
      setActiveId(id);
      if (id) loadMessages(id);
      else setMessages([]);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [loadMessages]);

  // ---------- autoscroll ----------
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }

  // ---------- navigation ----------
  function selectConversation(id: string) {
    if (busy) abortRef.current?.abort();
    setActiveId(id);
    setBanner("");
    window.history.pushState(null, "", `/chat/${id}`);
    loadMessages(id);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }

  function newChat() {
    if (busy) abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setBanner("");
    window.history.pushState(null, "", "/chat");
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }

  // ---------- streaming ----------
  async function runStream(body: Record<string, unknown>, assistantTmpId: string) {
    setBusy(true);
    setBanner("");
    stickRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    const update = (fn: (m: UiMessage) => UiMessage) =>
      setMessages((list) => list.map((m) => (m.id === assistantTmpId ? fn(m) : m)));

    let convId = (body.conversationId as string | undefined) ?? null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, mode, model, webSearch, deepThink }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({ error: "Request failed." }));
        update((m) => ({ ...m, pending: false, error: j.error || "Request failed." }));
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as StreamEvent;
          if (ev.type === "meta") {
            const realUserId = ev.userMessageId;
            setMessages((list) => {
              // replace the optimistic user message id with the real one
              const idx = [...list].reverse().findIndex((m) => m.role === "user");
              if (idx === -1) return list;
              const i = list.length - 1 - idx;
              const copy = [...list];
              copy[i] = { ...copy[i], id: realUserId };
              return copy;
            });
            if (!convId) {
              convId = ev.conversationId;
              setActiveId(convId);
              window.history.replaceState(null, "", `/chat/${convId}`);
              setConversations((cs) => [
                { id: convId!, title: "New chat", mode, model, pinned: false, updated_at: new Date().toISOString() },
                ...cs,
              ]);
            }
          } else if (ev.type === "text") {
            update((m) => ({ ...m, content: m.content + ev.text, status: undefined }));
          } else if (ev.type === "thinking") {
            update((m) => ({ ...m, thinking: (m.thinking ?? "") + ev.text }));
          } else if (ev.type === "status") {
            update((m) => ({ ...m, status: ev.text }));
          } else if (ev.type === "error") {
            update((m) => ({ ...m, error: ev.error }));
          } else if (ev.type === "done") {
            update((m) => ({ ...m, id: ev.messageId || m.id, pending: false }));
            setConversations((cs) => {
              const c = cs.find((x) => x.id === convId);
              const rest = cs.filter((x) => x.id !== convId);
              return c ? [{ ...c, title: ev.title || c.title, updated_at: new Date().toISOString() }, ...rest] : cs;
            });
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        // server keeps the partial answer; resync ids shortly
        if (convId) setTimeout(() => loadMessages(convId!), 1500);
      } else {
        update((m) => ({ ...m, error: "Connection lost. Please try again." }));
      }
    } finally {
      update((m) => ({ ...m, pending: false }));
      setBusy(false);
      abortRef.current = null;
      fetch("/api/me").then((r) => r.ok && r.json()).then((j) => j && setUsage(j.usage));
    }
  }

  function send(text: string, attachments: Attachment[]) {
    const userTmp = `tmp-u-${Date.now()}`;
    const asstTmp = `tmp-a-${Date.now()}`;
    setMessages((list) => [
      ...list,
      { id: userTmp, role: "user", content: text, attachments },
      { id: asstTmp, role: "assistant", content: "", attachments: [], pending: true },
    ]);
    runStream({ action: "send", conversationId: activeId ?? undefined, content: text, attachments }, asstTmp);
  }

  function regenerate() {
    if (!activeId) return;
    const asstTmp = `tmp-a-${Date.now()}`;
    setMessages((list) => {
      const lastUser = list.map((m) => m.role).lastIndexOf("user");
      return [...list.slice(0, lastUser + 1), { id: asstTmp, role: "assistant", content: "", attachments: [], pending: true }];
    });
    runStream({ action: "regenerate", conversationId: activeId }, asstTmp);
  }

  function edit(id: string, content: string) {
    if (!activeId) return;
    const asstTmp = `tmp-a-${Date.now()}`;
    setMessages((list) => {
      const i = list.findIndex((m) => m.id === id);
      if (i === -1) return list;
      return [...list.slice(0, i), { ...list[i], content }, { id: asstTmp, role: "assistant", content: "", attachments: [], pending: true }];
    });
    runStream({ action: "edit", conversationId: activeId, editMessageId: id, content }, asstTmp);
  }

  const activeConv = conversations.find((c) => c.id === activeId);
  const shareUrl = activeConv?.share_id && typeof window !== "undefined" ? `${window.location.origin}/share/${activeConv.share_id}` : "";

  async function setSharing(enabled: boolean) {
    if (!activeId) return;
    setShareBusy(true);
    const r = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: activeId, enabled }),
    });
    const j = await r.json().catch(() => ({}));
    setShareBusy(false);
    if (!r.ok) { setBanner(j.error || "Could not update sharing."); return; }
    setConversations((cs) => cs.map((c) => (c.id === activeId ? { ...c, share_id: j.shareId } : c)));
  }

  function exportChat() {
    const title = activeConv?.title ?? "Halo chat";
    const md = [`# ${title}`, ""]
      .concat(messages.map((m) => `**${m.role === "user" ? "You" : "Halo"}:**\n\n${m.content}\n`))
      .join("\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^\w\u0980-\u09FF -]+/g, "").trim() || "halo-chat"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const currentModel = models.find((m) => m.id === model);
  const modeInfo = getMode(mode);
  const empty = messages.length === 0 && !loadingMsgs;
  const firstName = profile?.full_name?.split(" ")[0];

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      {/* Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-40 transition-transform duration-200 lg:static lg:z-auto ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:hidden"
        }`}
      >
        <Sidebar
          conversations={conversations}
          activeId={activeId}
          profile={profile}
          usage={usage}
          onSelect={selectConversation}
          onNew={newChat}
          onChanged={(c) => setConversations((cs) => cs.map((x) => (x.id === c.id ? { ...x, ...c } : x)))}
          onDeleted={(id) => {
            setConversations((cs) => cs.filter((x) => x.id !== id));
            if (id === activeId) newChat();
          }}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-1 px-2">
          {!sidebarOpen && (
            <>
              <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800" title="Open sidebar">
                <PanelLeftOpen size={20} />
              </button>
              <button onClick={newChat} className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800" title="New chat">
                <SquarePen size={20} />
              </button>
            </>
          )}
          <div className="relative">
            <button onClick={() => setModelMenu(!modelMenu)} className="flex items-center gap-1 rounded-full px-3 py-2 font-display text-lg font-bold tracking-tight hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
              {currentModel?.label ?? "Halo AI"} <ChevronDown size={16} className="text-zinc-500" />
            </button>
            {modelMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setModelMenu(false)} />
                <div className="absolute left-0 top-12 z-20 w-72 rounded-3xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                  {models.map((m) => (
                    <button
                      key={m.id}
                      disabled={m.locked}
                      onClick={() => { setModel(m.id); setModelMenu(false); }}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-zinc-800 ${m.id === model ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 font-medium">
                          {m.label} {m.locked && <span className="flex items-center gap-0.5 rounded-full bg-gold-200 px-1.5 text-[10px] font-semibold text-gold-600 dark:bg-gold-400/15 dark:text-gold-300"><Lock size={10} /> Pro</span>}
                        </div>
                        <div className="text-xs text-zinc-500">{m.description}</div>
                      </div>
                      {m.id === model && <Check size={16} className="mt-1 text-halo-600 dark:text-halo-400" />}
                    </button>
                  ))}
                  {models.length === 0 && <div className="p-3 text-sm text-zinc-500">No models available.</div>}
                </div>
              </>
            )}
          </div>
          <div className="flex-1" />
          {activeId && messages.length > 0 && !busy && (
            <div className="relative flex items-center gap-1">
              <button onClick={exportChat} className="rounded-full p-2 text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800" title="Save chat as a Markdown file">
                <Download size={18} />
              </button>
              <button
                onClick={() => setShareOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                <Share2 size={15} /> Share
              </button>
              {shareOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShareOpen(false)} />
                  <div className="absolute right-0 top-11 z-20 w-80 rounded-3xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="flex items-center justify-between">
                      <div className="font-display text-lg font-bold">Share this chat</div>
                      <button onClick={() => setShareOpen(false)} className="rounded-full p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Close"><X size={16} /></button>
                    </div>
                    <p className="mt-1 text-sm text-zinc-500">Anyone with the link can read this chat. They can&apos;t reply or see your other chats.</p>
                    {shareUrl ? (
                      <>
                        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-zinc-100 p-2 dark:bg-zinc-800">
                          <Link2 size={15} className="shrink-0 text-zinc-500" />
                          <span className="truncate text-sm">{shareUrl}</span>
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={async () => { await navigator.clipboard.writeText(shareUrl); setCopiedLink(true); setTimeout(() => setCopiedLink(false), 1500); }}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gold-400 py-2 text-sm font-semibold text-zinc-950 hover:bg-gold-300"
                          >
                            {copiedLink ? <Check size={15} /> : <Link2 size={15} />} {copiedLink ? "Link copied" : "Copy link"}
                          </button>
                          <button disabled={shareBusy} onClick={() => setSharing(false)} className="rounded-full px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                            Stop sharing
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        disabled={shareBusy}
                        onClick={() => setSharing(true)}
                        className="mt-3 w-full rounded-full bg-halo-600 py-2.5 text-sm font-semibold text-white hover:bg-halo-700 disabled:opacity-60"
                      >
                        {shareBusy ? "Creating link…" : "Create link"}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </header>

        <div ref={scrollRef} onScroll={onScroll} className="scroll-thin relative flex-1 overflow-y-auto">
          {empty && (
            <>
              <div className="dusk-sky pointer-events-none absolute inset-0" />
              <div className="stars" />
            </>
          )}
          {empty ? (
            <div className="relative mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 pb-10 text-center">
              <div className="relative mb-4 flex flex-col items-center">
                <HaloRing className="relative z-10 w-52 drop-shadow-[0_0_24px_rgba(242,193,78,.45)] sm:w-64" />
                <div className="-mt-8 h-20 w-20 rounded-full bg-[radial-gradient(circle_at_40%_35%,#A99FFF,#4834C9)] shadow-[0_20px_60px_-10px_rgba(90,73,230,.8)] sm:h-24 sm:w-24" />
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
                {firstName ? `Hi ${firstName}, how can I help?` : "How can I help you today?"}
              </h1>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition ${mode === m.id ? "border-halo-600 bg-halo-600 text-white" : "border-zinc-200 bg-white/60 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:hover:bg-zinc-900"}`}
                  >
                    {m.emoji} {m.label}
                  </button>
                ))}
              </div>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-3">
                {modeInfo.starters.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s, [])}
                    disabled={busy}
                    className="rounded-3xl border border-zinc-200 bg-white/70 p-4 text-left text-sm leading-snug text-zinc-700 transition hover:border-halo-400 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-halo-500"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
              {loadingMsgs && <div className="text-center text-sm text-zinc-500">Loading…</div>}
              {messages.map((m, i) => (
                <MessageItem
                  key={m.id}
                  m={m}
                  isLast={i === messages.length - 1}
                  busy={busy}
                  onRegenerate={regenerate}
                  onEdit={edit}
                />
              ))}
            </div>
          )}
        </div>

        {banner && <div className="mx-auto mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{banner}</div>}
        {profile && (
          <Composer
            userId={profile.id}
            busy={busy}
            mode={mode}
            setMode={setMode}
            webSearch={webSearch}
            setWebSearch={setWebSearch}
            deepThink={deepThink}
            setDeepThink={setDeepThink}
            onSend={send}
            onStop={() => abortRef.current?.abort()}
          />
        )}
      </main>
    </div>
  );
}
