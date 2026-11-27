# Halo AI

A public, general-purpose AI assistant, similar to ChatGPT. Built with Next.js 15, Tailwind CSS, the Claude API and Supabase, and hosted on Vercel.

## Features
- Chat that streams replies live, with conversation memory. Built-in modes: Chat, Writing, Coding, Study, Research, Translate and Quick tools
- Three models (Fast / Smart / Pro), which the admin can manage. Pro-only models are tied to the user's plan
- Web search through Claude's web search tool, with a Sources list
- Image understanding, PDF analysis and text/code file analysis (uploads go to Supabase Storage)
- Voice input (Web Speech API, in English, Bangla, Arabic, Hindi or Urdu) and read-aloud
- Email/password and Google sign-in, private chat history, search across all messages, pin/rename/delete
- Markdown, code highlighting with a copy button, and copy/regenerate/edit on messages
- Dark/light mode and a responsive layout for mobile and desktop
- Custom instructions, profile, password change
- Admin dashboard with analytics (14-day usage, by model), users (plan, role, daily limit, ban), models, usage limits and extra system prompt
- Security: every AI call happens on the server, inputs are validated with zod, RLS is on every table, profile/conversation edits are limited by column grants, messages and usage logs are written only on the server, there are per-minute and per-day rate limits, and the system prompt resists prompt injection

## Architecture
```
Browser (React, Tailwind)
  ├─ Supabase JS (anon key + RLS): read chats/messages, rename/pin/delete, upload files, profile
  └─ /api/chat (NDJSON stream) ──► Next.js route (Node) ──► Claude API (streaming, web search, vision, PDF)
                                       │
                                       └─ Supabase service role: save messages, usage logs, limits
/api/me             profile, today's usage, allowed models
/api/admin/*        users, stats, models, settings (admin only, checked on the server)
```
Tables: `profiles`, `conversations`, `messages`, `usage_logs`, `ai_models`, `app_settings`, plus the storage bucket `attachments`. See `supabase/schema.sql`.

## Setup (about 10 minutes)
1. **Supabase**: create a project at supabase.com. Open SQL Editor, paste all of `supabase/schema.sql` and click Run.
   - Authentication → URL Configuration: set Site URL to your Vercel URL and add `https://YOUR-APP.vercel.app/auth/callback` to Redirect URLs.
   - Optional: Authentication → Providers → enable Google (needs a Google OAuth client).
2. **Claude API key**: get one at console.anthropic.com.
3. **Environment variables**: copy them from `.env.example` into Vercel (Project → Settings → Environment Variables), or into `.env.local` for local development:
   `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `NEXT_PUBLIC_SITE_URL`
4. **Deploy**: import the GitHub repo in Vercel and deploy. Sign up with an email listed in `ADMIN_EMAILS`, and that account becomes admin automatically.

## Local development
```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev
```

## Notes
- Plans (Free/Pro) are set by the admin. No payment gateway is connected yet. To sell Pro, add Stripe or bKash/SSLCommerz and set `profiles.plan` from its webhook.
- Voice input works in Chrome, Edge and Safari.
