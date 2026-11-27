import "server-only";
import { createAdminClient, createClient } from "./supabase/server";
import type { Profile } from "./types";
import { isConfigured } from "./config";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Returns the signed-in user and profile, or null. Promotes ADMIN_EMAILS to admin. */
export async function getSession(): Promise<{ userId: string; email: string; profile: Profile } | null> {
  if (!isConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  let { data: profile } = await admin.from("profiles").select("*").eq("id", user.id).maybeSingle();

  if (!profile) {
    // trigger may not have run (e.g. user created before schema) — create it
    const { data } = await admin
      .from("profiles")
      .upsert({ id: user.id, email: user.email, full_name: user.user_metadata?.full_name ?? "" })
      .select("*")
      .single();
    profile = data;
  }

  const email = (user.email ?? "").toLowerCase();
  if (profile && profile.role !== "admin" && adminEmails().includes(email)) {
    const { data } = await admin.from("profiles").update({ role: "admin" }).eq("id", user.id).select("*").single();
    profile = data ?? profile;
  }

  if (!profile) return null;
  return { userId: user.id, email, profile: profile as Profile };
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s || s.profile.role !== "admin") return null;
  return s;
}
