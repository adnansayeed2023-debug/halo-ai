"use client";
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // Placeholders keep pages rendering before Supabase is configured; requests just fail.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
  );
}
