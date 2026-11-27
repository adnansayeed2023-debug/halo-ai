"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, LogOut, MoreHorizontal, PanelLeftClose, Pencil, Pin, PinOff, Search, Settings, Shield, SquarePen, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeProvider";
import type { Conversation, Profile } from "@/lib/types";

function groupLabel(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400_000);
  if (days < 1 && new Date().getDate() === d.getDate()) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 7) return "Previous 7 days";
  if (days < 30) return "Previous 30 days";
  return "Older";
}

export function Sidebar({
  conversations,
  activeId,
  profile,
  usage,
  onSelect,
  onNew,
  onChanged,
  onDeleted,
  onClose,
}: {
  conversations: Conversation[];
  activeId: string | null;
  profile: Profile | null;
  usage: { used: number; limit: number } | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onChanged: (c: Conversation) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Conversation[] | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const supabase = createClient();

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults(null); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("search_conversations", { q });
      setResults((data as Conversation[]) ?? []);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  async function saveTitle(c: Conversation) {
    const t = title.trim().slice(0, 100);
    setRenaming(null);
    if (!t || t === c.title) return;
    const { error } = await supabase.from("conversations").update({ title: t }).eq("id", c.id);
    if (!error) onChanged({ ...c, title: t });
  }

  async function togglePin(c: Conversation) {
    setMenu(null);
    const { error } = await supabase.from("conversations").update({ pinned: !c.pinned }).eq("id", c.id);
    if (!error) onChanged({ ...c, pinned: !c.pinned });
  }

  async function remove(c: Conversation) {
    setMenu(null);
    if (!confirm(`Delete "${c.title}"?`)) return;
    const { error } = await supabase.from("conversations").delete().eq("id", c.id);
    if (!error) onDeleted(c.id);
  }

  const list = results ?? conversations;
  const pinned = results ? [] : list.filter((c) => c.pinned);
  const rest = results ? list : list.filter((c) => !c.pinned);
  const groups: [string, Conversation[]][] = [];
  if (pinned.length) groups.push(["Pinned", pinned]);
  for (const c of rest) {
    const label = results ? "Results" : groupLabel(c.updated_at);
    const g = groups.find((x) => x[0] === label);
    if (g) g[1].push(c);
    else groups.push([label, [c]]);
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-zinc-200/70 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between p-3">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight"><Logo size={28} /> Halo</Link>
        <div className="flex">
          <button onClick={onNew} className="rounded-lg p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800" title="New chat"><SquarePen size={18} /></button>
          <button onClick={onClose} className="rounded-lg p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800" title="Close sidebar"><PanelLeftClose size={18} /></button>
        </div>
      </div>

      <div className="px-3 pb-2">
        <button onClick={onNew} className="mb-3 flex w-full items-center justify-center gap-2 rounded-full bg-halo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-10px_rgba(90,73,230,.8)] hover:bg-halo-700">
          <SquarePen size={16} /> New chat
        </button>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats"
            className="w-full rounded-full bg-white py-2 pl-9 pr-8 text-sm outline-none ring-1 ring-zinc-200 focus:ring-2 focus:ring-halo-400 dark:bg-zinc-950 dark:ring-zinc-800"
          />
          {query && (
            <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400"><X size={15} /></button>
          )}
        </div>
      </div>

      <nav className="scroll-thin flex-1 overflow-y-auto px-2 pb-2">
        {groups.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-zinc-500">{results ? "No chats found." : "No chats yet."}</p>
        )}
        {groups.map(([label, items]) => (
          <div key={label} className="mb-3">
            <div className="px-3 py-1.5 text-xs font-medium text-zinc-500">{label}</div>
            {items.map((c) => (
              <div key={c.id} className={`group relative flex items-center rounded-xl ${c.id === activeId ? "bg-white shadow-sm dark:bg-zinc-800" : "hover:bg-white/60 dark:hover:bg-zinc-800/60"}`}>
                {renaming === c.id ? (
                  <div className="flex w-full items-center gap-1 px-2 py-1">
                    <input
                      autoFocus
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") saveTitle(c); if (e.key === "Escape") setRenaming(null); }}
                      onBlur={() => saveTitle(c)}
                      className="w-full rounded bg-white px-2 py-1 text-sm outline-none dark:bg-zinc-950"
                    />
                    <Check size={16} />
                  </div>
                ) : (
                  <button onClick={() => onSelect(c.id)} className="flex-1 truncate px-3 py-2 text-left text-sm">
                    {c.pinned && <Pin size={12} className="mr-1 inline text-gold-500" />}
                    {c.title}
                  </button>
                )}
                {renaming !== c.id && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setMenu(menu === c.id ? null : c.id); }}
                    className="mr-1 rounded p-1 text-zinc-500 opacity-100 hover:text-zinc-900 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:text-zinc-100"
                    aria-label="Chat options"
                  >
                    <MoreHorizontal size={16} />
                  </button>
                )}
                {menu === c.id && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenu(null)} />
                    <div className="absolute right-1 top-9 z-20 w-40 rounded-2xl border border-zinc-200 bg-white p-1 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                      <button onClick={() => togglePin(c)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                        {c.pinned ? <PinOff size={15} /> : <Pin size={15} />} {c.pinned ? "Unpin" : "Pin"}
                      </button>
                      <button onClick={() => { setMenu(null); setTitle(c.title); setRenaming(c.id); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                        <Pencil size={15} /> Rename
                      </button>
                      <button onClick={() => remove(c)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                        <Trash2 size={15} /> Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
        {usage && (
          <div className="mb-3 px-1">
            <div className="mb-1 flex justify-between text-xs text-zinc-500">
              <span>Today</span><span>{usage.used} / {usage.limit}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-gradient-to-r from-halo-500 to-gold-400" style={{ width: `${Math.min(100, (usage.used / Math.max(1, usage.limit)) * 100)}%` }} />
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-halo-600 to-halo-400 text-sm font-semibold text-white">
            {(profile?.full_name || profile?.email || "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{profile?.full_name || profile?.email}</div>
            <div className="text-xs capitalize text-zinc-500">{profile?.plan} plan</div>
          </div>
          <ThemeToggle />
        </div>
        <div className="mt-2 flex gap-1">
          <Link href="/settings" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800"><Settings size={15} /> Settings</Link>
          {profile?.role === "admin" && (
            <Link href="/admin" className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800"><Shield size={15} /> Admin</Link>
          )}
          <button
            onClick={async () => { await supabase.auth.signOut(); window.location.href = "/"; }}
            className="flex items-center justify-center rounded-lg px-3 py-2 text-sm hover:bg-zinc-200 dark:hover:bg-zinc-800"
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
