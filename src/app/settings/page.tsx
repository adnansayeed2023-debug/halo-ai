"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/ThemeProvider";
import type { Profile } from "@/lib/types";

const VOICE_LANGS = [
  { id: "en-US", label: "English" },
  { id: "bn-BD", label: "বাংলা (Bangla)" },
  { id: "ar-SA", label: "العربية (Arabic)" },
  { id: "hi-IN", label: "हिन्दी (Hindi)" },
  { id: "ur-PK", label: "اردو (Urdu)" },
];

export default function SettingsPage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/me").then(async (r) => {
      if (!r.ok) return;
      const j = await r.json();
      setProfile(j.profile);
      setUsage(j.usage);
      setName(j.profile.full_name ?? "");
      setInstructions(j.profile.custom_instructions ?? "");
    });
    setVoiceLang(localStorage.getItem("halo-voice-lang") || "en-US");
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setMsg(null);
    localStorage.setItem("halo-voice-lang", voiceLang);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name.trim().slice(0, 80), custom_instructions: instructions.slice(0, 3000) })
      .eq("id", profile.id);
    if (!error && password) {
      if (password.length < 8) {
        setSaving(false);
        setMsg({ ok: false, text: "New password must be at least 8 characters." });
        return;
      }
      const { error: pErr } = await supabase.auth.updateUser({ password });
      if (pErr) {
        setSaving(false);
        setMsg({ ok: false, text: pErr.message });
        return;
      }
      setPassword("");
    }
    setSaving(false);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Settings saved." });
  }

  async function deleteAllChats() {
    if (!profile || !confirm("Delete ALL your chats? This cannot be undone.")) return;
    const { error } = await supabase.from("conversations").delete().eq("user_id", profile.id);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "All chats deleted." });
  }

  const input = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 outline-none focus:border-halo-500 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/chat" className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <ArrowLeft size={18} /> Back to chat
        </Link>
        <ThemeToggle />
      </div>
      <h1 className="mb-6 text-2xl font-bold">Settings</h1>

      {!profile ? (
        <Loader2 className="animate-spin" />
      ) : (
        <form onSubmit={save} className="space-y-6">
          <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
            <h2 className="mb-4 font-semibold">Profile</h2>
            <label className="mb-1 block text-sm text-zinc-500">Email</label>
            <div className="mb-4 text-sm">{profile.email}</div>
            <label className="mb-1 block text-sm text-zinc-500">Display name</label>
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            <div className="mt-4 flex gap-6 text-sm">
              <div><span className="text-zinc-500">Plan:</span> <span className="font-medium capitalize">{profile.plan}</span></div>
              {usage && <div><span className="text-zinc-500">Used today:</span> <span className="font-medium">{usage.used} / {usage.limit}</span></div>}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
            <h2 className="mb-1 font-semibold">Custom instructions</h2>
            <p className="mb-3 text-sm text-zinc-500">Tell Halo how to respond, e.g. &quot;Keep answers short&quot;, &quot;I&apos;m a university student in Dhaka&quot;, &quot;Reply in Bangla&quot;.</p>
            <textarea className={`${input} min-h-[140px]`} value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={3000} />
            <div className="mt-1 text-right text-xs text-zinc-500">{instructions.length}/3000</div>
          </section>

          <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
            <h2 className="mb-3 font-semibold">Voice input language</h2>
            <select className={input} value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)}>
              {VOICE_LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <p className="mt-2 text-xs text-zinc-500">Read-aloud picks the language automatically from the answer.</p>
          </section>

          <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
            <h2 className="mb-3 font-semibold">Change password</h2>
            <input className={input} type="password" placeholder="New password (leave empty to keep)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </section>

          {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"}`}>{msg.text}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={deleteAllChats} className="rounded-xl px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
              Delete all chats
            </button>
            <button disabled={saving} className="flex items-center gap-2 rounded-xl bg-halo-600 px-5 py-2.5 font-medium text-white hover:bg-halo-700 disabled:opacity-60">
              {saving && <Loader2 size={16} className="animate-spin" />} Save
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
