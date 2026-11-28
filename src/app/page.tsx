import Link from "next/link";
import { BookOpen, Brain, Code2, FileText, Globe, Languages, Mic, PenLine, Share2 } from "lucide-react";
import { Logo, HaloRing } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeProvider";
import { HeroDemo } from "@/components/HeroDemo";

const CAPABILITIES = [
  { icon: PenLine, title: "Write and rewrite", text: "Emails, CVs, captions and essays in the tone you need." },
  { icon: Code2, title: "Code with a live preview", text: "Write, explain and fix code. HTML runs right in the chat." },
  { icon: Brain, title: "Think deeper", text: "Turn on deep thinking for hard maths, plans and decisions." },
  { icon: Globe, title: "Search the web", text: "Fresh answers on news, prices and facts, with sources." },
  { icon: FileText, title: "Read your files", text: "Drop in a PDF, photo or notes and ask questions about it." },
  { icon: Languages, title: "Translate", text: "Natural translation between Bangla, English, Arabic and more." },
  { icon: BookOpen, title: "Study help", text: "Step-by-step explanations and quick quizzes before exams." },
  { icon: Mic, title: "Talk out loud", text: "Speak your question and hear the answer read back." },
  { icon: Share2, title: "Share a chat", text: "Send anyone a read-only link, or save the chat as a file." },
];

const GREETINGS = [
  { text: "হ্যালো", lang: "bn" },
  { text: "Hello", lang: "en" },
  { text: "مرحبا", lang: "ar" },
  { text: "नमस्ते", lang: "hi" },
  { text: "سلام", lang: "ur" },
  { text: "Hola", lang: "es" },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Sky */}
      <div className="dusk-sky pointer-events-none absolute inset-x-0 top-0 h-[900px]" />
      <div className="stars h-[900px]" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
          <Logo size={30} /> Halo
        </Link>
        <nav className="flex items-center gap-1">
          <ThemeToggle />
          <Link href="/login" className="rounded-full px-4 py-2 text-sm font-medium hover:bg-zinc-200/70 dark:hover:bg-white/10">
            Sign in
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-8 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-16">
        <div className="animate-rise">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 py-1 pl-1 pr-3 text-sm text-zinc-600 backdrop-blur dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">
            <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-semibold text-zinc-950">New</span>
            Deep thinking and live code preview
          </div>
          <h1 className="font-display text-[2.9rem] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-[5.2rem]">
            Ask in Bangla, English or Arabic. Halo answers clearly.
          </h1>
          <p className="mt-7 max-w-lg text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            A free AI assistant for writing, studying, coding and everyday questions. It reads your files, searches the web and thinks harder when you need it to.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href="/login?signup=1"
              className="rounded-full bg-gold-400 px-8 py-4 font-semibold text-zinc-950 shadow-[0_10px_40px_-8px_rgba(242,193,78,.7)] transition hover:-translate-y-0.5 hover:bg-gold-300"
            >
              Start chatting free
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-zinc-300 px-7 py-4 font-medium transition hover:bg-white/70 dark:border-white/15 dark:hover:bg-white/10"
            >
              I have an account
            </Link>
          </div>
          <p className="mt-5 text-sm text-zinc-500">No credit card. Works on your phone and computer.</p>
        </div>

        <div className="relative animate-rise [animation-delay:.15s]">
          {/* The signature: a halo floating over the conversation */}
          <HaloRing className="pointer-events-none absolute -top-12 left-1/2 w-[105%] -translate-x-1/2 drop-shadow-[0_0_30px_rgba(242,193,78,.45)]" />
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-halo-600/20 blur-3xl dark:bg-halo-500/25" />
          <div className="relative z-10 mt-20">
            <HeroDemo />
          </div>
        </div>
      </section>

      {/* Languages */}
      <section className="relative z-10 border-y border-zinc-200/80 bg-white/40 py-10 backdrop-blur dark:border-white/10 dark:bg-white/[0.03]">
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-center text-sm text-zinc-500">Halo understands you in the language you think in</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
            {GREETINGS.map((g) => (
              <span key={g.text} lang={g.lang} className="font-display text-3xl font-bold text-zinc-300 transition hover:text-gold-500 dark:text-zinc-700 dark:hover:text-gold-400 sm:text-4xl">
                {g.text}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-24">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_2fr]">
          <h2 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            One assistant for the whole day.
          </h2>
          <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-halo-600/10 text-halo-600 ring-1 ring-halo-600/15 dark:bg-halo-500/15 dark:text-halo-400 dark:ring-halo-400/20">
                  <Icon size={20} />
                </span>
                <div className="mt-4 font-semibold">{title}</div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing */}
      <section className="relative z-10 mx-5 mb-16 overflow-hidden rounded-[40px] bg-zinc-950 px-6 pb-16 pt-28 text-center text-zinc-50 ring-1 ring-white/10 sm:mx-auto sm:max-w-6xl">
        <div className="stars-always pointer-events-none absolute inset-0" />
        <div className="horizon pointer-events-none absolute inset-x-0 bottom-0 h-2/3" />
        <HaloRing className="pointer-events-none absolute left-1/2 top-6 w-[300px] -translate-x-1/2 drop-shadow-[0_0_30px_rgba(242,193,78,.5)]" />
        <h2 className="relative mx-auto max-w-3xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
          Your next question deserves a clear answer.
        </h2>
        <Link
          href="/login?signup=1"
          className="relative mt-10 inline-block rounded-full bg-gold-400 px-8 py-4 font-semibold text-zinc-950 shadow-[0_10px_40px_-8px_rgba(242,193,78,.7)] transition hover:-translate-y-0.5 hover:bg-gold-300"
        >
          Start chatting free
        </Link>
      </section>

      <footer className="relative z-10 py-8 text-center text-sm text-zinc-500">
        © {new Date().getFullYear()} Halo AI. Halo can make mistakes, so double-check important information.
      </footer>
    </main>
  );
}
