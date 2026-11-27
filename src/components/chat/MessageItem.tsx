"use client";
import { useEffect, useState } from "react";
import { Brain, Check, ChevronDown, Copy, FileText, Pencil, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { Markdown } from "./Markdown";
import { Logo, RingSpinner } from "../Logo";
import { createClient } from "@/lib/supabase/client";
import { speak, stopSpeaking } from "@/lib/speech";
import type { Attachment } from "@/lib/types";

export interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments: Attachment[];
  thinking?: string;
  pending?: boolean; // streaming in progress
  status?: string; // e.g. "Searching the web…"
  error?: string;
}

function AttachmentView({ a }: { a: Attachment }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    createClient()
      .storage.from("attachments")
      .createSignedUrl(a.path, 3600)
      .then(({ data }) => alive && setUrl(data?.signedUrl ?? null));
    return () => {
      alive = false;
    };
  }, [a.path]);

  if (a.type.startsWith("image/")) {
    return url ? (
      <a href={url} target="_blank" rel="noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={a.name} className="max-h-64 rounded-xl border border-zinc-200 object-cover dark:border-zinc-700" />
      </a>
    ) : (
      <div className="h-32 w-40 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
    );
  }
  return (
    <a
      href={url ?? undefined}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
    >
      <FileText size={18} className="text-halo-500" />
      <span className="max-w-[200px] truncate">{a.name}</span>
    </a>
  );
}

export function MessageItem({
  m,
  isLast,
  busy,
  onRegenerate,
  onEdit,
}: {
  m: UiMessage;
  isLast: boolean;
  busy: boolean;
  onRegenerate: () => void;
  onEdit: (id: string, content: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  const [showThoughts, setShowThoughts] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(m.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const btn = "rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

  if (m.role === "user") {
    return (
      <div className="group flex animate-fadein flex-col items-end gap-2">
        {m.attachments.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2">
            {m.attachments.map((a) => <AttachmentView key={a.path} a={a} />)}
          </div>
        )}
        {editing ? (
          <div className="w-full max-w-[85%] rounded-2xl border border-zinc-300 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-[80px] w-full resize-y bg-transparent outline-none"
              autoFocus
            />
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => { setEditing(false); setDraft(m.content); }} className="rounded-lg px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                Cancel
              </button>
              <button
                onClick={() => { setEditing(false); if (draft.trim() && draft !== m.content) onEdit(m.id, draft.trim()); }}
                className="rounded-lg bg-halo-600 px-3 py-1.5 text-sm text-white hover:bg-halo-700"
              >
                Save & send
              </button>
            </div>
          </div>
        ) : (
          m.content && (
            <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-halo-600 px-4 py-2.5 text-white shadow-[0_6px_20px_-10px_rgba(90,73,230,.7)]">
              {m.content}
            </div>
          )
        )}
        {!editing && !busy && !m.id.startsWith("tmp-") && (
          <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <button className={btn} onClick={copy} title="Copy">{copied ? <Check size={15} /> : <Copy size={15} />}</button>
            <button className={btn} onClick={() => { setDraft(m.content); setEditing(true); }} title="Edit">
              <Pencil size={15} />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="group flex animate-fadein gap-3">
      <div className="mt-0.5 shrink-0"><Logo size={28} /></div>
      <div className="min-w-0 flex-1">
        {m.status && m.pending && (
          <div className="mb-2 flex items-center gap-2 text-sm text-zinc-500"><RingSpinner size={16} /> {m.status}</div>
        )}
        {m.thinking && (
          <div className="mb-3">
            <button
              onClick={() => setShowThoughts((v) => !v)}
              className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              aria-expanded={showThoughts}
            >
              <Brain size={13} className="text-gold-500" />
              {m.pending && !m.content ? "Thinking" : "Thought process"}
              <ChevronDown size={13} className={`transition ${showThoughts ? "rotate-180" : ""}`} />
            </button>
            {showThoughts && (
              <div className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap border-l-2 border-gold-400 pl-3 text-sm leading-relaxed text-zinc-500 scroll-thin">
                {m.thinking}
              </div>
            )}
          </div>
        )}
        {m.content ? (
          <Markdown content={m.content + (m.pending ? " ▍" : "")} />
        ) : m.pending ? (
          !m.status && !m.thinking && <div className="flex h-7 items-center"><RingSpinner /></div>
        ) : null}
        {m.error && (
          <div className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{m.error}</div>
        )}
        {!m.pending && m.content && (
          <div className="mt-1 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <button className={btn} onClick={copy} title="Copy">{copied ? <Check size={15} /> : <Copy size={15} />}</button>
            <button
              className={btn}
              title={speaking ? "Stop reading" : "Read aloud"}
              onClick={() => {
                if (speaking) { stopSpeaking(); setSpeaking(false); }
                else if (speak(m.content, () => setSpeaking(false))) setSpeaking(true);
              }}
            >
              {speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            {isLast && !busy && (
              <button className={btn} onClick={onRegenerate} title="Regenerate"><RefreshCw size={15} /></button>
            )}
          </div>
        )}
        {!m.pending && !m.content && m.error && isLast && !busy && (
          <button className={`${btn} mt-1 flex items-center gap-1 text-sm`} onClick={onRegenerate}>
            <RefreshCw size={14} /> Try again
          </button>
        )}
      </div>
    </div>
  );
}
