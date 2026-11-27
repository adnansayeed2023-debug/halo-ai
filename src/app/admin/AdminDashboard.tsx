"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Bot, Loader2, Plus, Save, Settings2, Trash2, Users } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeProvider";
import type { AiModel, Profile } from "@/lib/types";

type Tab = "overview" | "users" | "models" | "settings";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j as T;
}

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";
const input = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-halo-500 dark:border-zinc-700 dark:bg-zinc-950";

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("overview");
  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <BarChart3 size={16} /> },
    { id: "users", label: "Users", icon: <Users size={16} /> },
    { id: "models", label: "Models", icon: <Bot size={16} /> },
    { id: "settings", label: "Limits & prompt", icon: <Settings2 size={16} /> },
  ];
  return (
    <main className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/chat" className="rounded-lg p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800"><ArrowLeft size={18} /></Link>
            <h1 className="text-2xl font-bold">Admin dashboard</h1>
          </div>
          <ThemeToggle />
        </div>
        <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-zinc-200/60 p-1 dark:bg-zinc-900">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === t.id ? "bg-white shadow-sm dark:bg-zinc-800" : "text-zinc-600 dark:text-zinc-400"}`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        {tab === "overview" && <Overview />}
        {tab === "users" && <UsersTab />}
        {tab === "models" && <ModelsTab />}
        {tab === "settings" && <SettingsTab />}
      </div>
    </main>
  );
}

function ErrorBox({ text }: { text: string }) {
  return text ? <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{text}</div> : null;
}

// ---------------- Overview ----------------
interface Stats {
  totals: { users: number; conversations: number; messages: number };
  days: { date: string; requests: number; tokens: number; users: number }[];
  byModel: Record<string, { requests: number; input: number; output: number }>;
}

function Overview() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<Stats>("/api/admin/stats").then(setS).catch((e) => setErr(e.message)); }, []);
  if (err) return <ErrorBox text={err} />;
  if (!s) return <Loader2 className="animate-spin" />;
  const max = Math.max(1, ...s.days.map((d) => d.requests));
  const totalReq = s.days.reduce((a, d) => a + d.requests, 0);
  const totalTok = s.days.reduce((a, d) => a + d.tokens, 0);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Users", s.totals.users],
          ["Conversations", s.totals.conversations],
          ["Messages", s.totals.messages],
          ["AI requests (14d)", totalReq],
          ["Tokens (14d)", totalTok.toLocaleString()],
        ].map(([k, v]) => (
          <div key={k as string} className={card}>
            <div className="text-sm text-zinc-500">{k}</div>
            <div className="mt-1 text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className={card}>
        <h2 className="mb-4 font-semibold">Requests per day (last 14 days)</h2>
        <div className="flex h-48 items-end gap-1.5">
          {s.days.map((d) => (
            <div key={d.date} className="group relative flex flex-1 flex-col items-center justify-end">
              <div className="w-full rounded-t-md bg-gradient-to-t from-halo-600 to-purple-500" style={{ height: `${(d.requests / max) * 100}%`, minHeight: d.requests ? 4 : 1 }} />
              <div className="mt-1 text-[10px] text-zinc-500">{d.date.slice(8)}</div>
              <div className="pointer-events-none absolute -top-10 hidden whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-xs text-white group-hover:block">
                {d.date}: {d.requests} req · {d.users} users
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={card}>
        <h2 className="mb-3 font-semibold">Usage by model (14d)</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500"><tr><th className="py-2">Model</th><th>Requests</th><th>Input tokens</th><th>Output tokens</th></tr></thead>
          <tbody>
            {Object.entries(s.byModel).map(([m, v]) => (
              <tr key={m} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="py-2 font-mono text-xs">{m}</td><td>{v.requests}</td><td>{v.input.toLocaleString()}</td><td>{v.output.toLocaleString()}</td>
              </tr>
            ))}
            {Object.keys(s.byModel).length === 0 && <tr><td colSpan={4} className="py-4 text-zinc-500">No usage yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- Users ----------------
type U = Profile & { today: number };

function UsersTab() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    api<{ users: U[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`).then((j) => setUsers(j.users)).catch((e) => setErr(e.message));
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  async function patch(id: string, changes: Partial<Profile>) {
    setErr("");
    try {
      const { user } = await api<{ user: Profile }>("/api/admin/users", { method: "PATCH", body: JSON.stringify({ id, ...changes }) });
      setUsers((us) => us?.map((u) => (u.id === id ? { ...u, ...user } : u)) ?? null);
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className={card}>
      <ErrorBox text={err} />
      <input className={`${input} mb-4 w-full sm:w-80`} placeholder="Search by email or name" value={q} onChange={(e) => setQ(e.target.value)} />
      {!users ? <Loader2 className="animate-spin" /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-zinc-500">
              <tr><th className="py-2">User</th><th>Joined</th><th>Today</th><th>Plan</th><th>Role</th><th>Daily limit</th><th>Status</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="py-2"><div className="font-medium">{u.full_name || "—"}</div><div className="text-xs text-zinc-500">{u.email}</div></td>
                  <td className="text-xs text-zinc-500">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>{u.today}</td>
                  <td>
                    <select className={input} value={u.plan} onChange={(e) => patch(u.id, { plan: e.target.value as Profile["plan"] })}>
                      <option value="free">Free</option><option value="pro">Pro</option>
                    </select>
                  </td>
                  <td>
                    <select className={input} value={u.role} onChange={(e) => patch(u.id, { role: e.target.value as Profile["role"] })}>
                      <option value="user">User</option><option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>
                    <input
                      className={`${input} w-24`}
                      type="number"
                      min={0}
                      placeholder="plan"
                      defaultValue={u.daily_limit ?? ""}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        if (v !== u.daily_limit) patch(u.id, { daily_limit: v });
                      }}
                    />
                  </td>
                  <td>
                    <button
                      onClick={() => patch(u.id, { banned: !u.banned })}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium ${u.banned ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300" : "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300"}`}
                    >
                      {u.banned ? "Banned · unban" : "Active · ban"}
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={7} className="py-4 text-zinc-500">No users found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-zinc-500">Leave the daily limit empty to use the plan limit. Plans control which models a user can pick and their default limit.</p>
    </div>
  );
}

// ---------------- Models ----------------
const emptyModel: AiModel = { id: "", label: "", description: "", enabled: true, is_default: false, plan_required: "free", sort_order: 10 };

function ModelsTab() {
  const [models, setModels] = useState<AiModel[] | null>(null);
  const [draft, setDraft] = useState<AiModel>(emptyModel);
  const [err, setErr] = useState("");
  const load = () => api<{ models: AiModel[] }>("/api/admin/models").then((j) => setModels(j.models)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function save(m: AiModel) {
    setErr("");
    try { await api("/api/admin/models", { method: "POST", body: JSON.stringify(m) }); await load(); return true; }
    catch (e) { setErr((e as Error).message); return false; }
  }
  async function remove(id: string) {
    if (!confirm(`Remove model ${id}?`)) return;
    try { await api(`/api/admin/models?id=${encodeURIComponent(id)}`, { method: "DELETE" }); load(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <ErrorBox text={err} />
      <div className={card}>
        <h2 className="mb-4 font-semibold">AI models</h2>
        {!models ? <Loader2 className="animate-spin" /> : (
          <div className="space-y-3">
            {models.map((m) => <ModelRow key={m.id} m={m} onSave={save} onDelete={() => remove(m.id)} />)}
          </div>
        )}
      </div>
      <div className={card}>
        <h2 className="mb-3 font-semibold">Add model</h2>
        <div className="grid gap-2 sm:grid-cols-4">
          <input className={input} placeholder="API id, e.g. claude-sonnet-5-5" value={draft.id} onChange={(e) => setDraft({ ...draft, id: e.target.value.trim() })} />
          <input className={input} placeholder="Label" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
          <input className={input} placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <button onClick={async () => { if (await save(draft)) setDraft(emptyModel); }} className="flex items-center justify-center gap-1 rounded-lg bg-halo-600 px-3 py-2 text-sm text-white hover:bg-halo-700">
            <Plus size={16} /> Add
          </button>
        </div>
      </div>
    </div>
  );
}

function ModelRow({ m, onSave, onDelete }: { m: AiModel; onSave: (m: AiModel) => Promise<boolean>; onDelete: () => void }) {
  const [v, setV] = useState(m);
  const dirty = JSON.stringify(v) !== JSON.stringify(m);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
      <div className="w-full font-mono text-xs text-zinc-500 sm:w-44">{m.id}</div>
      <input className={`${input} w-32`} value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
      <input className={`${input} min-w-[160px] flex-1`} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      <select className={input} value={v.plan_required} onChange={(e) => setV({ ...v, plan_required: e.target.value as AiModel["plan_required"] })}>
        <option value="free">Free+</option><option value="pro">Pro only</option>
      </select>
      <input className={`${input} w-16`} type="number" value={v.sort_order} onChange={(e) => setV({ ...v, sort_order: Number(e.target.value) })} title="Order" />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} /> On</label>
      <label className="flex items-center gap-1 text-sm"><input type="radio" checked={v.is_default} onChange={() => setV({ ...v, is_default: true })} /> Default</label>
      <button disabled={!dirty} onClick={() => onSave(v)} className="rounded-lg p-2 text-halo-600 hover:bg-halo-50 disabled:opacity-30 dark:hover:bg-halo-600/20" title="Save"><Save size={16} /></button>
      <button onClick={onDelete} className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40" title="Delete"><Trash2 size={16} /></button>
    </div>
  );
}

// ---------------- Settings ----------------
interface Settings { plan_limits: { free: number; pro: number }; rate_per_minute: number; system_prompt_extra: string }

function SettingsTab() {
  const [s, setS] = useState<Settings | null>(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api<Settings>("/api/admin/settings").then(setS).catch((e) => setErr(e.message)); }, []);
  if (!s) return err ? <ErrorBox text={err} /> : <Loader2 className="animate-spin" />;

  async function save() {
    setSaving(true); setErr(""); setOk(false);
    try { await api("/api/admin/settings", { method: "PATCH", body: JSON.stringify(s) }); setOk(true); }
    catch (e) { setErr((e as Error).message); }
    setSaving(false);
  }

  return (
    <div className="space-y-4">
      <ErrorBox text={err} />
      <div className={card}>
        <h2 className="mb-4 font-semibold">Usage limits</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm">Free plan — messages/day
            <input className={`${input} mt-1 w-full`} type="number" min={0} value={s.plan_limits.free} onChange={(e) => setS({ ...s, plan_limits: { ...s.plan_limits, free: Number(e.target.value) } })} />
          </label>
          <label className="text-sm">Pro plan — messages/day
            <input className={`${input} mt-1 w-full`} type="number" min={0} value={s.plan_limits.pro} onChange={(e) => setS({ ...s, plan_limits: { ...s.plan_limits, pro: Number(e.target.value) } })} />
          </label>
          <label className="text-sm">Max messages per minute (per user)
            <input className={`${input} mt-1 w-full`} type="number" min={1} value={s.rate_per_minute} onChange={(e) => setS({ ...s, rate_per_minute: Number(e.target.value) })} />
          </label>
        </div>
      </div>
      <div className={card}>
        <h2 className="mb-1 font-semibold">Extra system instructions</h2>
        <p className="mb-3 text-sm text-zinc-500">Added to every conversation on top of Halo&apos;s built-in rules (which cannot be overridden). E.g. announcements, house style, topics to emphasise.</p>
        <textarea className={`${input} min-h-[180px] w-full`} value={s.system_prompt_extra} onChange={(e) => setS({ ...s, system_prompt_extra: e.target.value })} maxLength={8000} />
      </div>
      <div className="flex items-center justify-end gap-3">
        {ok && <span className="text-sm text-green-600">Saved.</span>}
        <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl bg-halo-600 px-5 py-2.5 font-medium text-white hover:bg-halo-700 disabled:opacity-60">
          {saving && <Loader2 size={16} className="animate-spin" />} Save settings
        </button>
      </div>
    </div>
  );
}
