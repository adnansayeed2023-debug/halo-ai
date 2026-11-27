"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Brain, Globe, Loader2, Mic, MicOff, Paperclip, Square, X, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getRecognition } from "@/lib/speech";
import { MODES } from "@/lib/modes";
import type { Attachment } from "@/lib/types";

const ACCEPT = "image/png,image/jpeg,image/gif,image/webp,application/pdf,text/*,.md,.csv,.json,.py,.js,.ts,.tsx,.jsx,.html,.css";
const MAX_SIZE = 10 * 1024 * 1024;

export function Composer({
  userId,
  busy,
  mode,
  setMode,
  webSearch,
  setWebSearch,
  deepThink,
  setDeepThink,
  onSend,
  onStop,
}: {
  userId: string;
  busy: boolean;
  mode: string;
  setMode: (m: string) => void;
  webSearch: boolean;
  setWebSearch: (v: boolean) => void;
  deepThink: boolean;
  setDeepThink: (v: boolean) => void;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<(Attachment & { uploading?: boolean; preview?: string })[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [error, setError] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<ReturnType<typeof getRecognition>>(null);

  useEffect(() => {
    setVoiceLang(localStorage.getItem("halo-voice-lang") || "en-US");
  }, []);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 220) + "px";
  }, [text]);

  async function addFiles(list: FileList | File[]) {
    setError("");
    const supabase = createClient();
    for (const f of Array.from(list).slice(0, 5 - files.length)) {
      if (f.size > MAX_SIZE) { setError(`${f.name} is larger than 10 MB.`); continue; }
      const safe = f.name.replace(/[^\w.\-]+/g, "_").slice(-80);
      const path = `${userId}/${crypto.randomUUID()}-${safe}`;
      const type = f.type || (/\.md$/i.test(f.name) ? "text/markdown" : "text/plain");
      const preview = f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined;
      setFiles((p) => [...p, { path, name: f.name, type, size: f.size, uploading: true, preview }]);
      const { error } = await supabase.storage.from("attachments").upload(path, f, { contentType: type });
      if (error) {
        setError(`Upload failed: ${error.message}`);
        setFiles((p) => p.filter((x) => x.path !== path));
      } else {
        setFiles((p) => p.map((x) => (x.path === path ? { ...x, uploading: false } : x)));
      }
    }
  }

  function removeFile(path: string) {
    setFiles((p) => p.filter((x) => x.path !== path));
    createClient().storage.from("attachments").remove([path]);
  }

  function submit() {
    if (busy || files.some((f) => f.uploading)) return;
    const t = text.trim();
    if (!t && files.length === 0) return;
    onSend(t, files.map(({ path, name, type, size }) => ({ path, name, type, size })));
    setText("");
    setFiles([]);
  }

  function toggleMic() {
    if (listening) { recRef.current?.stop(); return; }
    const rec = getRecognition();
    if (!rec) { setError("Voice input isn't supported in this browser. Try Chrome or Edge."); return; }
    recRef.current = rec;
    rec.lang = voiceLang;
    rec.continuous = false;
    rec.interimResults = true;
    const base = text ? text + " " : "";
    rec.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setText(base + s);
    };
    rec.onerror = (e) => { if (e.error !== "aborted" && e.error !== "no-speech") setError(`Voice error: ${e.error}`); };
    rec.onend = () => setListening(false);
    rec.start();
    setListening(true);
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-4 sm:pb-4">
      {error && <div className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</div>}
      <div
        className="rounded-[28px] border border-zinc-200 bg-white shadow-[0_12px_40px_-18px_rgba(20,18,58,.35)] transition focus-within:border-halo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-halo-500"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
      >
        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {files.map((f) => (
              <div key={f.path} className="relative flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-2 pr-7 text-sm dark:border-zinc-700 dark:bg-zinc-800">
                {f.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.preview} alt="" className="h-9 w-9 rounded-lg object-cover" />
                ) : (
                  <FileText size={18} className="text-halo-500" />
                )}
                <span className="max-w-[140px] truncate">{f.name}</span>
                {f.uploading && <Loader2 size={14} className="animate-spin" />}
                <button onClick={() => removeFile(f.path)} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 hover:bg-zinc-200 dark:hover:bg-zinc-700" aria-label="Remove file">
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          ref={taRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }}
          placeholder={listening ? "Listening…" : "Ask Halo anything"}
          className="block max-h-[220px] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 outline-none placeholder:text-zinc-400"
          maxLength={30000}
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
          <button onClick={() => fileRef.current?.click()} disabled={files.length >= 5} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800" title="Attach files (images, PDF, text)">
            <Paperclip size={18} />
          </button>
          <button
            onClick={() => setWebSearch(!webSearch)}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm ${webSearch ? "bg-gold-200/70 text-gold-600 dark:bg-gold-400/15 dark:text-gold-300" : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
            title="Search the web for fresh answers"
            aria-pressed={webSearch}
          >
            <Globe size={16} /> <span className="hidden sm:inline">Search</span>
          </button>
          <button
            onClick={() => setDeepThink(!deepThink)}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm ${deepThink ? "bg-gold-200/70 text-gold-600 dark:bg-gold-400/15 dark:text-gold-300" : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
            title="Think deeper before answering (slower, better for hard problems)"
            aria-pressed={deepThink}
          >
            <Brain size={16} /> <span className="hidden sm:inline">Think</span>
          </button>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="max-w-[130px] cursor-pointer rounded-full bg-transparent px-2 py-1.5 text-sm text-zinc-600 outline-none hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            title="Assistant mode"
          >
            {MODES.map((m) => <option key={m.id} value={m.id}>{m.emoji} {m.label}</option>)}
          </select>
          <div className="flex-1" />
          <button onClick={toggleMic} className={`rounded-full p-2 ${listening ? "bg-red-500 text-white animate-pulse" : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"}`} title="Voice input">
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          {busy ? (
            <button onClick={onStop} className="rounded-full bg-zinc-950 p-2.5 text-white dark:bg-zinc-100 dark:text-zinc-950" title="Stop">
              <Square size={18} fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={(!text.trim() && files.length === 0) || files.some((f) => f.uploading)}
              className="rounded-full bg-gold-400 p-2.5 text-zinc-950 transition hover:bg-gold-300 disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
              title="Send"
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-zinc-500">Halo AI can make mistakes. Check important info.</p>
    </div>
  );
}
