/** True once Supabase env vars are set (NEXT_PUBLIC_* values are inlined at build time). */
export const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
