import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./types";

export async function getSetting<T>(admin: SupabaseClient, key: string, fallback: T): Promise<T> {
  const { data } = await admin.from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function dailyLimitFor(admin: SupabaseClient, profile: Profile): Promise<number> {
  if (profile.daily_limit != null) return profile.daily_limit;
  const limits = await getSetting<Record<string, number>>(admin, "plan_limits", { free: 40, pro: 400 });
  return limits[profile.plan] ?? 40;
}

/** Checks the per-minute burst limit and the daily message limit. */
export async function checkLimits(
  admin: SupabaseClient,
  profile: Profile
): Promise<{ ok: true; used: number; limit: number } | { ok: false; error: string }> {
  if (profile.banned) return { ok: false, error: "Your account has been suspended." };

  const perMinute = Number(await getSetting(admin, "rate_per_minute", 8));
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count: recent } = await admin
    .from("usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .gte("created_at", minuteAgo);
  if ((recent ?? 0) >= perMinute) {
    return { ok: false, error: "You're sending messages too fast. Please wait a moment." };
  }

  const limit = await dailyLimitFor(admin, profile);
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: used } = await admin
    .from("usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .gte("created_at", dayStart.toISOString());
  if ((used ?? 0) >= limit) {
    return { ok: false, error: `Daily limit reached (${limit} messages). It resets at 00:00 UTC.` };
  }
  return { ok: true, used: used ?? 0, limit };
}
