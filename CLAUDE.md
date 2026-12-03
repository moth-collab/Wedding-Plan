# OUR DAY — project guide for Claude Code

A wedding planner for one couple (Moth and partner, wedding **27 Oct 2027**), plus a public RSVP page for guests.
UI language is **Thai**. Currency THB, timezone Asia/Bangkok, dates shown DD/MM/YYYY (optional Buddhist year).

> ⚠️ **This is production.** The Supabase project holds the couple's real wedding data
> (1 workspace, 2 members, live records). Never run destructive SQL, never reset the
> database, and never seed demo data into it. Test UI changes in **demo mode** (below).

## Where things live

| | |
|---|---|
| App (couple, login required) | https://moth-collab.github.io/Wedding-Plan/ → `index.html` |
| Guest RSVP page | `https://moth-collab.github.io/Wedding-Plan/rsvp/?k=<rsvp_token>` → `rsvp/` |
| Hosting | GitHub Pages, branch `main`, root. Every push to `main` deploys in ~1–2 min. No build step. |
| Backend | Supabase project **`our-day`**, ref `izkgvtbqvokxksrppxlm` (org "moth-collab's Org", free plan, ap-southeast-1) |
| Schema | `supabase/schema.sql` (applied as migration `20261027024417_our_day_core`) |
| Optional calendar invites | `apps-script/` (Google Apps Script, not deployed yet) |

## Stack and architecture

- **No framework, no build.** `index.html` is a single file (~250 KB): CSS in `<style>`, all app JS in the last `<script>`.
  Loads `supabase-js@2.45.4` UMD from jsDelivr and `config.js` (Supabase URL + **anon** key, which is public by design).
- Rendering: each view is a function returning an HTML string (`vHome`, `vTasks`, `vBudget`, `vGuests`, `vGifts`,
  `vIdeas`, `vVendors`, `vUs`, `vCalendar`, `vOptions`, `vDay`). `render()` rebuilds `#main` and restores focus.
  Hash routes: `#home #tasks #budget #guests #gifts #ideas #vendors #us #calendar #options #day`.
- Events: one delegated listener. `data-act="name"` → `ACT.name(id)`, `data-chg` → `CHG`, `data-ui="key"` → `S.ui[key]`,
  `<form data-form="name">` → `FORMS.name`. Modals/forms via `openForm({title, fields, values, onSave, onDelete, validate, mount})`.
- Always escape user text with `esc()` when building HTML.
- Section markers in `index.html` (search for `/* ===`): constants, utils, state, calculations, render core, each view,
  modal/form infra, entity forms, actions, demo, live boot (Supabase).

### Data model (Supabase)

- `workspaces` (settings jsonb, `invite_code`, `rsvp_token`), `workspace_members` (user_id, partner `A`/`B`, email; max 2).
- `records(workspace_id, col, id, data jsonb)` — one table for every collection:
  `tasks expenses vendors guests events ideas polls memories quests answers activity wday gifts`.
  Adding a collection = add it to `COLS` in `index.html` **and** to the `col` check constraint (new migration).
- RLS: members of a workspace only (`is_member()`). RPCs: `create_workspace`, `join_workspace(code)`,
  `rotate_invite_code`, `submit_rsvp(token, payload)` (anon, used by the RSVP page; matches guests by email/phone/name).
- Realtime on `records`, `workspaces`, `workspace_members`. Private storage bucket `files`, path `<workspace_id>/...`.
- Client `Store.put/del/settings` writes optimistically and queues one write per document.

### Money rules (budget) — keep these intact

- Cash remaining = total budget − **actually paid** payments.
- Committed-unpaid (agreed price minus paid) is shown separately from paid.
- Projected final = Σ max(agreed ?? estimated, paid) per expense — no double counting when status changes.
- See `expCalc()` and `budget()`.

## Working on it

- **Preview locally:** `python3 -m http.server 8000` in the repo root, open http://localhost:8000.
  Logging in hits the real database — use **"ลองดูโหมดตัวอย่าง" (demo mode)** on the login screen for UI work;
  demo data lives in `startDemo()` and is never saved.
- **Database changes:** add a new file under `supabase/migrations/` (or update `schema.sql` and apply as a new migration
  with the Supabase CLI or MCP). Run the security advisor afterwards. Never edit RLS to be looser without asking.
- **Before pushing:** syntax-check the app script (extract the last `<script>` and `node --check`), and click through
  every route in demo mode at desktop width and at ~390px phone width (no horizontal scroll).
- Commit to `main` only when asked; it deploys straight to the live site.

## Design system

Ivory paper background with faint grain, sage green (`--sage`), dusty rose (`--rose`), champagne (`--champ`).
Display font **Trirong** (headings, couple names, big numbers), body **Anuphan**. Tokens are in `:root`, with dark-mode
overrides under `prefers-color-scheme` and `[data-theme]`. Signature elements: the arch-shaped countdown with botanical
sprigs (`sprigs()`), couple monogram in the sidebar, calendar-tile dates. Phone layer: frosted top/tab bars, floating
**+** quick-add (`ACT.fab`), tables become cards under 640px (`table.rt` + `data-l` labels).
Do **not** add letter-spacing or uppercase to Thai text.

## Auth notes / known limits

- Login: email + password (default) or email magic link. Supabase's built-in email is rate-limited (a few per hour);
  a custom SMTP would lift it. Changing "Confirm email" or other auth security settings is the owner's call.
- iPhone home-screen app keeps a separate session from Safari, so magic links don't land in it; use Safari or password.
- Free plan pauses the project after 7 days without traffic (data kept; restore from dashboard).

## Open ideas (not built)

Google Calendar invites for guests (`apps-script/` ready, needs owner's Google account), what-if budget scenarios saved
for later, automated reminders / weekly digest, receipt OCR, export to PDF, wedding website section on the RSVP page.

## Owner preferences

- Moth communicates in Thai; reply in Thai unless asked otherwise.
- Keep everything usable on a phone first.
