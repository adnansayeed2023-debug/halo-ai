"use client";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

type Demo = { id: string; label: string; ask: string; plain: string };

const DEMOS: Demo[] = [
  {
    id: "write",
    label: "Write",
    ask: "আমার বসকে একটা ইমেইল লিখে দাও, কাল জ্বরের জন্য অফিসে আসতে পারব না",
    plain: "Subject: Sick leave for tomorrow\nDear Mr. Rahman,\nI have a fever and won't be able to come to the office tomorrow. I'll keep my phone on for anything urgent.\nThank you for understanding,\nRafi",
  },
  {
    id: "study",
    label: "Study",
    ask: "Explain photosynthesis like I'm 12",
    plain: "Plants are tiny food factories.\n1. Leaves catch sunlight.\n2. Roots drink water, leaves breathe in carbon dioxide.\n3. Sunlight turns them into sugar for energy, and oxygen comes out for us to breathe.",
  },
  {
    id: "code",
    label: "Code",
    ask: "Python: reverse a string",
    plain: "text = \"Halo\"\nprint(text[::-1])  # olaH\n\nThe slice [::-1] walks the string backwards, one character at a time.",
  },
  {
    id: "translate",
    label: "Translate",
    ask: "Translate to Arabic: Thank you for your help",
    plain: "شكرًا لك على مساعدتك\n(Shukran laka ʿala musāʿadatik)\nTo a woman: شكرًا لكِ على مساعدتكِ",
  },
];

/** Interactive example chat: tap a tab and Halo "types" the answer. */
export function HeroDemo() {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(DEMOS[0].plain.length);
  const demo = DEMOS[active];

  useEffect(() => {
    if (active === 0 && shown === demo.plain.length) return;
    setShown(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setShown(demo.plain.length); return; }
    const t = setInterval(() => {
      setShown((n) => {
        if (n >= demo.plain.length) { clearInterval(t); return n; }
        return n + 3;
      });
    }, 16);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const text = demo.plain.slice(0, shown);
  const typing = shown < demo.plain.length;
  const isCode = demo.id === "code";

  return (
    <div className="relative rounded-[30px] bg-gradient-to-br from-gold-300/80 via-halo-400/40 to-halo-600/60 p-px shadow-[0_40px_120px_-40px_rgba(90,73,230,.75)]">
      <div className="rounded-[29px] bg-white/90 p-5 backdrop-blur-xl dark:bg-zinc-900/90 sm:p-6">
        <div role="tablist" aria-label="Example chats" className="mb-5 flex gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-800/80">
          {DEMOS.map((d, i) => (
            <button
              key={d.id}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                i === active ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-zinc-50" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="min-h-[260px]">
          <div key={demo.id} className="ml-auto w-fit max-w-[88%] animate-fadein rounded-3xl rounded-br-lg bg-halo-600 px-4 py-3 text-[15px] text-white">
            {demo.ask}
          </div>
          <div className="mt-5 flex gap-3">
            <div className="shrink-0"><Logo size={30} /></div>
            {isCode ? (
              <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap rounded-2xl bg-zinc-950 p-4 font-mono text-[13px] leading-relaxed text-zinc-100 dark:bg-zinc-950">
                {text}{typing && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-gold-400" />}
              </pre>
            ) : (
              <p
                dir="auto"
                className={`min-w-0 flex-1 whitespace-pre-line text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200 ${demo.id === "translate" ? "text-lg" : ""}`}
              >
                {text}{typing && <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-gold-400" />}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
