# Reteach

Upload your lecture notes and your lecturer's past questions. Get short study sessions that change when you struggle, ending in practice written the way your lecturer writes. Built first for students with ADHD, useful to anyone.

**Live demo:** https://reteachmeee.vercel.app/

Choose **Try the sample course** to use it without an account.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev:practice   # free: AI replies are made up, for testing screens
npm run dev            # real: uses the key in .env.local
npm test               # free: tests use a stand-in, never the real AI
```

With no key at all, `npm run dev` still runs the full sample course from prepared lessons, which the app labels as prepared.

## Settings

Copy `.env.example` to `.env.local`. It is git-ignored.

| Name | What it is |
|---|---|
| `ANTHROPIC_API_KEY` | Server only. Never give it a `VITE_` name. |
| `DAILY_AI_LIMIT` | Most AI requests per day for everyone. 1500 if unset. One 500 page PDF can use about 300. |
| `TRUST_PROXY` | Set to `1` only behind a proxy that sets `X-Forwarded-For`. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Public by design. Needed when building **and** when running. |

The request limits are counted in memory, so on serverless hosting each copy counts separately. Set a spending limit in the Claude Console too.

## Accounts

1. Make a Supabase project. Paste `supabase/schema.sql` into its SQL editor and run it once. Then do the same with `supabase/update-1.sql`, which adds private storage for original PDFs, and `supabase/update-2.sql`, which lets long PDFs be read a part at a time. Last, run `supabase/update-3.sql`, which allows pictures of past question pages. If you ever run update 1 again, run 2 and 3 again after it.
2. Put the project URL and the publishable key (`sb_publishable_...`) in `.env.local`. The secret key is not used.
3. Under Auth, URL Configuration, set the Site URL to your live address, so links in emails (new accounts, password resets) open your site.
4. Under Auth, choose whether new accounts must confirm their email. Supabase's built-in email sends only 2 messages an hour, so for a demo either turn confirmation off or connect your own email service.

Free Supabase projects pause after about 7 days of low activity. Without Supabase, work is saved in the browser only, and **anyone who can open the site can use the AI with their own notes**, so set it up before sharing a live link.

## Host it

On a Node server: `npm run build`, then `npm start` (uses `PORT`, or 3000). The files in `api/` also work as Vercel functions.

## How it works

- `src/lib/engine.js` decides everything: survey answers to session rules, when to re-teach, which method is next, and topic status. The AI only writes content.
- `src/lib/pdf.js` reads PDFs in the browser. Pages with code, drawings or little text are also sent as pictures to `api/pages.js`, which describes diagrams exactly.
- `api/outline.js` splits each lecture into topics and cards. Every card keeps the page it came from, and the app lists pages it made nothing from.
- `src/lib/plan.js` works the study plan out fresh from today, so a missed day just moves forward.
- `api/` holds the AI calls. Each reply is checked against a schema and retried once.
- `shared/sample.js` is the sample course. `public/sample.pdf` holds the same notes as pages, so change both together.

## AI use

Lessons, questions and feedback are written by Claude Haiku 5.5 (Anthropic) from the student's own material. The code, the sample course and its prepared lessons were written with Claude Code.
