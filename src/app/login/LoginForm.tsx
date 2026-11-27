"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { Loader2 } from "lucide-react";
import { isConfigured } from "@/lib/config";

export default function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(params.get("signup") ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(params.get("error") ? "Sign-in link failed or expired. Please try again." : "");
  const [info, setInfo] = useState("");
  const next = params.get("next") ?? "/chat";

  const supabase = createClient();
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: `${origin}/auth/callback?next=/chat`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/chat");
          router.refresh();
        } else {
          setInfo("Check your email to confirm your account, then sign in.");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin}/auth/callback?next=/settings`,
        });
        if (error) throw error;
        setInfo("If that email exists, a reset link is on its way.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function google() {
    setError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setError(error.message);
  }

  const input =
    "w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 outline-none focus:border-halo-500 focus:ring-2 focus:ring-halo-500/20 dark:border-zinc-700 dark:bg-zinc-950";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="dusk-sky pointer-events-none absolute inset-0" />
      <div className="relative w-full max-w-sm rounded-[32px] border border-zinc-200 bg-white/85 p-7 shadow-[0_30px_80px_-30px_rgba(20,18,58,.45)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/85">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 font-display text-2xl font-bold tracking-tight">
          <Logo size={36} /> Halo
        </Link>
        {!isConfigured && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-center text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Halo AI is launching soon. Sign-up opens once setup is finished.
          </div>
        )}
        <h1 className="mb-6 text-center font-display text-2xl font-bold tracking-tight">
          {mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset password"}
        </h1>

        {mode !== "reset" && (
          <>
            <button
              onClick={google}
              disabled={!isConfigured}
              type="button"
              className="flex w-full items-center justify-center gap-3 rounded-full border border-zinc-300 bg-white py-3 font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800"
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C41.4 35.3 44 30 44 24c0-1.3-.1-2.4-.4-3.5z"/>
              </svg>
              Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
              <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" /> OR <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </>
        )}

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <input className={input} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          )}
          <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          {mode !== "reset" && (
            <input
              className={input}
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
          {info && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950/50 dark:text-green-300">{info}</p>}
          <button
            disabled={loading || !isConfigured}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gold-400 py-3 font-semibold text-zinc-950 hover:bg-gold-300 disabled:opacity-50"
          >
            {loading && <Loader2 size={18} className="animate-spin" />}
            {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
          </button>
        </form>

        <div className="mt-5 space-y-2 text-center text-sm text-zinc-600 dark:text-zinc-400">
          {mode === "signin" && (
            <>
              <button className="hover:underline" onClick={() => setMode("reset")}>Forgot password?</button>
              <p>
                No account? <button className="font-medium text-halo-600 hover:underline dark:text-halo-400" onClick={() => setMode("signup")}>Sign up</button>
              </p>
            </>
          )}
          {mode !== "signin" && (
            <p>
              Have an account? <button className="font-medium text-halo-600 hover:underline dark:text-halo-400" onClick={() => setMode("signin")}>Sign in</button>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
