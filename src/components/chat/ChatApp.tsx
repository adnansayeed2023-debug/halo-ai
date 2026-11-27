"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Lock, PanelLeftOpen, SquarePen } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MODES, getMode } from "@/lib/modes";
import { Sidebar } from "./Sidebar";
import { Composer } from "./Composer";
import { MessageItem, type UiMessage } from "./MessageItem";
import { Logo } from "../Logo";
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
      .select("id,title,mode,model,pinned,updated_at")
      .order("updated_at", { ascending: false })
      .limit(300);
    setConversations((data as Conversation[]) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    setLoadingMsgs(true);
    const { data, error } = await supabase
      .from("messages")
      .select("id,role,content,attachments,created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    setLoadingMsgs(false);
    if (error) { setBanner("Could not load this chat."); return; }
    setMessages((data ?? []).map((m) => ({ id: m.id, role: m.role, content: m.content, attachments: m.attachments ?? [] })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadMe();
    loadConversations();
    if (initialId) loadMessages(initialId);
    setSidebarOpen(window.innerWidth >= 1024);
    setWebSearch(localStorage.getItem("halo-web") === "1");
  }, [initialId, loadMe, loadConversations, loadMessages]);

  useEffect(() => localStorage.setItem("halo-web", webSearch ? "1" : "0"), [webSearch]);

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
        body: JSON.stringify({ ...body, mode, model, webSearch }),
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

  const currentModel = models.find((m) => m.id === model);
  const modeInfo = getMode(mode);
  const empty = messages.length === 0 && !loadingMsgs;
  const firstName = profile?.full_name?.split(" ")[0];

  return (
    <div className="flex h-[100dvh] overflow-hidden">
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
            <button onClick={() => setModelMenu(!modelMenu)} className="flex items-center gap-1 rounded-lg px-3 py-2 text-lg font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800">
              {currentModel?.label ?? "Halo AI"} <ChevronDown size={16} className="text-zinc-500" />
            </button>
            {modelMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setModelMenu(false)} />
                <div className="absolute left-0 top-11 z-20 w-72 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                  {models.map((m) => (
                    <button
                      key={m.id}
                      disabled={m.locked}
                      onClick={() => { setModel(m.id); setModelMenu(false); }}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-zinc-800 ${m.id === model ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 font-medium">
                          {m.label} {m.locked && <span className="flex items-center gap-0.5 rounded bg-purple-100 px-1.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"><Lock size={10} /> PRO</span>}
                        </div>
                        <div className="text-xs text-zinc-500">{m.description}</div>
                      </div>
                      {m.id === model && <span className="mt-1 h-2 w-2 rounded-full bg-halo-500" />}
                    </button>
                  ))}
                  {models.length === 0 && <div className="p-3 text-sm text-zinc-500">No models available.</div>}
                </div>
              </>
            )}
          </div>
        </header>

        <div ref={scrollRef} onScroll={onScroll} className="scroll-thin flex-1 overflow-y-auto">
          {empty ? (
            <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 pb-10 text-center">
              <div className="relative mb-5">
                <div className="halo-glow absolute -inset-10 opacity-70" />
                <Logo size={60} />
              </div>
              <h1 className="text-2xl font-semibold sm:text-3xl">
                {firstName ? `Hi ${firstName}, how can I help?` : "How can I help you today?"}
              </h1>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${mode === m.id ? "border-halo-500 bg-halo-50 text-halo-700 dark:bg-halo-600/20 dark:text-halo-300" : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"}`}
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
                    className="rounded-2xl border border-zinc-200 p-3 text-left text-sm text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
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
            onSend={send}
            onStop={() => abortRef.current?.abort()}
          />
        )}
      </main>
    </div>
  );
}
