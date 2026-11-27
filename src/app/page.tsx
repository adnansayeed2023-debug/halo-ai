import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeProvider";
import { MODES } from "@/lib/modes";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="halo-glow pointer-events-none absolute left-1/2 top-[-200px] h-[600px] w-[900px] -translate-x-1/2 opacity-60" />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <Logo /> Halo AI
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
            Sign in
          </Link>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-3xl px-5 pb-16 pt-16 text-center sm:pt-24">
        <div className="mx-auto mb-6 w-fit"><Logo size={72} /></div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Your smart assistant,{" "}
          <span className="bg-gradient-to-r from-halo-500 to-purple-500 bg-clip-text text-transparent">for everything.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          Chat, write, code, study, research and translate in English, Bangla, Arabic and more. Upload files and images, search the web, and talk with your voice.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/login?signup=1" className="rounded-xl bg-halo-600 px-6 py-3 font-medium text-white shadow-lg shadow-halo-600/30 hover:bg-halo-700">
            Start for free
          </Link>
          <Link href="/login" className="rounded-xl border border-zinc-300 px-6 py-3 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900">
            Sign in
          </Link>
        </div>
      </section>

      <section className="relative z-10 mx-auto grid max-w-5xl gap-4 px-5 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => (
          <div key={m.id} className="rounded-2xl border border-zinc-200 bg-white/70 p-5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-2xl">{m.emoji}</div>
            <div className="mt-2 font-semibold">{m.label}</div>
            <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{m.description}</div>
          </div>
        ))}
        <div className="rounded-2xl border border-zinc-200 bg-white/70 p-5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-2xl">🎙️</div>
          <div className="mt-2 font-semibold">Voice, files & web</div>
          <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Speak your questions, upload PDFs and images, get live answers from the web.</div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-zinc-200 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800">
        © {new Date().getFullYear()} Halo AI. AI can make mistakes, so check important information.
      </footer>
    </main>
  );
}
