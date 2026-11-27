import Link from "next/link";
import { BookOpen, Brain, Code2, FileText, Globe, Languages, Mic, PenLine, Share2 } from "lucide-react";
import { Logo, HaloRing } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeProvider";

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

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="dusk-sky pointer-events-none absolute inset-x-0 top-0 h-[780px]" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
          <Logo size={30} /> Halo
        </Link>
        <nav className="flex items-center gap-1">
          <ThemeToggle />
          <Link href="/login" className="rounded-full px-4 py-2 text-sm font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
            Sign in
          </Link>
        </nav>
      </header>

      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div className="animate-rise">
          <h1 className="font-display text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-7xl">
            Ask in Bangla, English or Arabic. Halo answers clearly.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">
            A free AI assistant for writing, studying, coding and everyday questions. It reads your files, searches the web and thinks harder when you need it to.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/login?signup=1"
              className="rounded-full bg-gold-400 px-7 py-3.5 font-semibold text-zinc-950 shadow-[0_8px_30px_-6px_rgba(242,193,78,.6)] transition hover:bg-gold-300"
            >
              Start chatting free
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-zinc-300 px-7 py-3.5 font-medium transition hover:border-zinc-400 hover:bg-white/60 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              I have an account
            </Link>
          </div>
        </div>

        {/* A real exchange, shown instead of a feature grid */}
        <div className="relative animate-rise [animation-delay:.15s]">
          <HaloRing className="pointer-events-none absolute -top-16 left-1/2 w-[110%] -translate-x-1/2" />
          <div className="relative mt-12 rounded-[28px] border border-zinc-200 bg-white/85 p-5 shadow-[0_30px_80px_-30px_rgba(20,18,58,.45)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/85 sm:p-6">
            <div className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-halo-600 px-4 py-3 text-white">
              আমার বসকে একটা ইমেইল লিখে দাও, কাল জ্বরের জন্য অফিসে আসতে পারব না
            </div>
            <div className="mt-5 flex gap-3">
              <div className="shrink-0"><Logo size={30} /></div>
              <div className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                <p className="font-semibold">Subject: Sick leave for tomorrow</p>
                <p className="mt-2">Dear Mr. Rahman,</p>
                <p className="mt-2">
                  I have a fever and won&apos;t be able to come to the office tomorrow. I&apos;ll keep my phone on for anything urgent and will catch up as soon as I&apos;m back.
                </p>
                <p className="mt-2">Thank you for understanding,<br />Rafi</p>
                <p className="mt-3 text-sm text-zinc-500">Want a Bangla version too?</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-24">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">What you can do with Halo</h2>
        <ul className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 border-t border-zinc-200 pt-6 dark:border-zinc-800">
              <Icon size={22} className="mt-0.5 shrink-0 text-halo-600 dark:text-halo-400" />
              <div>
                <div className="font-semibold">{title}</div>
                <p className="mt-1 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative z-10 mx-5 mb-16 overflow-hidden rounded-[32px] bg-zinc-950 px-6 py-14 text-center text-zinc-50 sm:mx-auto sm:max-w-6xl dark:bg-zinc-900">
        <HaloRing className="pointer-events-none absolute -top-6 left-1/2 w-[360px] -translate-x-1/2 opacity-80" />
        <h2 className="relative mt-24 font-display text-3xl font-bold tracking-tight sm:text-5xl">Your next question deserves a clear answer.</h2>
        <Link href="/login?signup=1" className="relative mt-8 inline-block rounded-full bg-gold-400 px-7 py-3.5 font-semibold text-zinc-950 hover:bg-gold-300">
          Start chatting free
        </Link>
      </section>

      <footer className="relative z-10 border-t border-zinc-200 py-8 text-center text-sm text-zinc-500 dark:border-zinc-800">
        © {new Date().getFullYear()} Halo AI. Halo can make mistakes, so double-check important information.
      </footer>
    </main>
  );
}
