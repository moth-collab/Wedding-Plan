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
| Guest RSVP page | `https://moth-collab.github.io/Wedding-Plan/rsvp/?k=<rsvp_token>` → `rsvp/` (content/config in `rsvp/config.js`). **"Everlasting Love" design (Dec 2026)**: one long editorial page on ivory paper, tokens in `:root` (`--ivory --cream --blush --rose --gold --sage --cocoa`; buttons use `--rose-deep:#9E6266` because white on #C98F91 fails contrast), fonts Playfair Display (English headings) + Allura/Charmonman (names) + **Prompt** (Thai and all UI). Opens with a CSS 3D envelope in a wine room (`#env`, flap + rose wax seal `waxSVG`, "A special invitation for you" `#envTo` (named when the guest is known), "Open invitation" button `#envGo` + seal tap, "Skip intro" `#envSkip`, no autoplay sound, page is `inert` until opened; skipped on later visits in the session). Top bar `#topbar` (monogram, section links `#navLinks` with a sliding gold `.nav-ind` at ≥1100px, menu sheet `#menu` below that, music / text size / language / RSVP); fixed bottom RSVP bar `#rsvpBar` on phones (hides near the hero CTA, RSVP, wishes and footer, while typing and while the menu is open). Sections: hero `#cover` (typography first, **no photo**: gold hairline frame `.hero-frame`, blush `.hero-glow`, small rose corners `.hero-fl`, monogram ring `#mono`, "You are invited to the wedding of" `#heroInv`, names `#names` as `<span>A</span><i>&</i><span>B</span>`, gold divider, date `#dateTh` split into weekday `.wd` + date `.dm`, `#dateNum`, message `#heroMsg` (`config.heroMessage`, else a built-in line), countdown, CTAs, day-of box `#today`; not full-height on phones so the date shows in the first screen), essentials card `#essentials` (date, time + "Bangkok time", venue + address; View location = `mapLink`, Google Calendar `gcalLink()` with `ctz=Asia/Bangkok`, `.ics`; calendar buttons only for a valid ISO date and time), letter `#welcomeSec` + song polaroid, "Our Journey" `#story` / `#gallery.journey` (photos in `rsvp/photos/`, 1200px, metadata stripped, listed in `config.photos` as `{src, alt, pos}` (`pos` = object-position crop point), 0–10 used, **section hidden when the list is empty**; `config.en.photos` gives English `alt` by index only. **No captions** (the couple asked for none). Layout = scattered prints `.j-wall` > `figure.jp` (ivory print border, tilt `--rot`, slight overlaps, some taped `.tape` / `.tape.tr`, no star/sparkle decorations), absolutely placed from the `WIDE` (≥700px, clusters of 3) / `NARROW` (clusters of 2) tables in the script, every other cluster mirrored; `one` for a single photo, `tail`/`two` for leftovers; the wall's aspect-ratio comes from the layout. Prints fly in as they scroll into view (own IntersectionObserver, off for reduced motion), straighten on hover. A photo that fails to load is dropped and the wall laid out again. Lightbox `dialog#lb`: prev/next (buttons, arrow keys, swipe), counter, close by ✕ / Esc / backdrop; `#lb.one` for a single photo. The thank-you card box is `#tyStory`), `#schedule` timeline (`.tl`, icons from the title or `icon:`), `#location` venue card (address, Google Maps / directions / copy / 3D) + getting-there list (`venue.getThere`) + 3D block `#vp-3d`, `#theme` swatches + dress do/avoid, `#faqSec` accordion (`config.faq`, only answered questions show) + emergency contacts card `#sos` (`config.contacts` `{name, role, roleEn, phone, line}`, shown only with a phone number; Call `tel:` + LINE; section hidden when both are empty), `#rsvp`, `#wishes` postcard guestbook (up to 3 photos), footer `#closing` (thanks, RSVP / save the date / share, back to top). **RSVP is 3 steps** in one `form#form` (white card with gold corners `.fc-corner` from `img/deco/corner.svg`, thin gold step line, burgundy active step): 1 attendance cards `.att` "Joyfully accept / ยินดีไปร่วมงาน" and "Regretfully decline / ไม่สามารถไปร่วมงานได้" side by side, "Not sure yet" as a quieter full-width row (values yes / no / maybe unchanged) → 2 name, plus-ones, dietary requirements (required for yes/maybe: checkbox chips `DIET` `[name=dietOpt]`, "No restrictions" is exclusive, allergy/other ask for `#dietMore`; `dietText(false)` sends one Thai string in `diet` ("ไม่มี" for none, e.g. "มังสวิรัติ, แพ้อาหาร: กุ้ง"), `setDiet()` parses it back for returning guests), email, phone (plus/diet/phone hidden for "no") → 3 opens with a recap of the reply (`drawRecap()` into `#recap`, edit buttons jump back to step 1 or 2), then side, note, card code, consent + honeypot `website`; `STEPS`, `goStep()`, `validate(d,keys)` per step, `collect()` payload unchanged, `sending` guard + `#rsvpBusy`. Only after the server answers ok, ends on a wax-seal thank-you ("Thank you, <callName or name>", gold `.sparks`, `divider.svg`, the Thai line, a lead per reply, signed by the couple) with the day/time/place, calendar buttons and the 1080×1920 story card (`drawStory`). Below it, `.ty-wish` invites a wish ("Write a wish & add photos" `#tyWish`, scrolls to `#wishes` and focuses the message; gentler copy for "no"). English by default with a ไทย switch (`?lang=th`, remembered per device); English for couple-written text in `config.en`; the couple's names (`en.nameA/nameB/fullA/fullB`, game nicknames via `en.nicknames`) are shown in English on the Thai page too (Thai name sizing only via `html.th-names` when the names are Thai), static UI text in `DICT` + `T(th,en)`. Thai text is joined into phrases with U+2060 word joiners (MutationObserver). Scroll reveal only when JS sets `html.rv-on`; everything honours reduced motion. Link params: `&to=Name` greets ("Dear Khun …" / "เรียน คุณ…" via `enName`/`thName`, also in `#pTo` and the envelope) and pre-fills; `&g=<guest key>` calls `guest_card` ("you already replied" + edit, check-in QR on the day) and `card_open`; `&pv=1` preview (cream `.pv` hints, nothing sent; also on localhost = `PREVIEW`); with no `?k` on the live site (`NOLINK`) the `#demo` notice says the link is missing and sending returns the link error, never a thank-you; `&day=1` / `&day=09:30` previews day-of mode (`body.dayof`: now/next first, countdown hidden). Music: `config.musicYouTube` / `config.music`, starts with the envelope. Share image `rsvp/img/og-v2.jpg`. `config.maxPlus` is 1; a guest's `plusMax` overrides it |
| Guest quiz game | `https://moth-collab.github.io/Wedding-Plan/game/?k=<rsvp_token>` → `game/` (`?board=1` projector leaderboard, `?embed=1` app preview; sample questions only when there is no token). **"Everlasting Love" redesign (Dec 2026)**: same ivory/rose tokens and fonts as `rsvp/` (Playfair, Allura, Prompt), rose corners from `rsvp/img/` on wide screens, no dark stage. The code is split into DATA (config, `RANKS`, sample), GAME LOGIC (`P` play state, `checkAnswer`, `submitPlay`) and PRESENTATION. Welcome: rose + monogram seal, "How Well Do You Know Us?" with the Thai subtitle, question count, estimated time (`SEC_PER_Q`), prize, scoreboard name, "Let’s play" and "Back to the invitation" (`../rsvp/?k=`). Question screen: one card, A–D answer cards (bow tie / gown for "who" questions), select then **Check my answer**; keys A–D / 1–6. Each check calls RPC **`game_answer(token, play, i, choice)`**, which locks the answer server-side and only then returns right/wrong, the right choice and the question's optional `note` ("เกร็ดหลังเฉลย", edited in the app). Right = sage, miss = blush + the right answer shown with a friendly line. Score chip, "N in a row" streak, gold progress bar. `submit_game` gets `play` and scores only the locked answers (one play per name as before). **One play per device**: on the live game the play is kept in `localStorage` (`ourday-game:<token>`, `STORE`), so a reload or a new tab resumes it and a finished play shows its result again ("One play per phone" note); together with the server's one play per name. Preview keeps it in `sessionStorage` per tab and can play again. A changed question count starts fresh. Result: percentage dial, x of n correct, rank title from `RANKS` (90 Wedding Soulmate / 70 Love Expert / 40 Good Friend / 0 Newly Acquainted; override with `config.gameRanks`), message, place on the board, medal for the top 3, petals ≥70%. Share: text only (no link, no token, no guest details) via Web Share, LINE (`line.me/R/share?text=`), copy, or the 1080×1920 score card (`drawScore`). "Play again" only in preview. Sound effects are off until the guest turns them on (Web Audio, starts on that tap). English by default, `?lang=th` or the top-bar button (`game-lang`); nicknames map via `config.en.nicknames`. While the game is closed the page counts down to the wedding (`?wait=1` previews it). **Live room (Kahoot style)**: when the app has a room open, the page plays it instead (checked on load and every 6 s from the waiting / welcome screen, `watchLive`): join with a name (`game_live_join`, one name per room, one player per phone per round via `localStorage` `ourday-live:<token>`), lobby, then each question on every phone at once with the server's countdown, one tap answers (`game_live_answer`, locked, no right/wrong until the reveal), reveal (right / wrong / time's up, +points, rank, note), final rank + top 5. Polls `game_live` every 1.5 s, clock synced from the server's `now`. `?live=1` with no link previews it with a scripted room (`demoLive`) Projector board: podium, FLIP rows, flashes, petals for a new leader; pretend players without a token |
| Team run sheet | `team/?t=<settings.teamToken>` → `team/index.html`, read-only day-of schedule, contacts, booked vendors, places, things to bring (RPC `team_sheet`). Created/rotated in the app's day view |
| Hosting | GitHub Pages, branch `main`, root. Every push to `main` deploys in ~1–2 min. No build step. |
| Backend | Supabase project **`our-day`**, ref `izkgvtbqvokxksrppxlm` (org "moth-collab's Org", free plan, ap-southeast-1) |
| Schema | `supabase/schema.sql` (migration `20261027024417_our_day_core`) + `supabase/migrations/20261203090000_guest_wishes_game.sql` + `20261203120000_guest_keys_team_sheet.sql` (applied 2026-12-03) + `20261204090000_card_open.sql` + `20261204100000_prospects.sql` (applied 2026-12-04) + `20261205090000_game_answer.sql` (applied 2026-12-05) + `20261206090000_game_live.sql` (applied 2026-12-06) |
| Google Sheet / Apps Script | `apps-script/Code.gs`, deployed as a Web app (URL in `rsvp/config.js` `calendarEndpoint`). Every RSVP is appended to the sheet; the app's daily backup (`action:'backup'`, key = `settings.backupKey`, trust-on-first-use) writes "สำรอง · …" tabs; `installTriggers()` adds a daily `keepAlive` so the free Supabase project doesn't pause; Calendar invites optional (`setup`). After editing Code.gs redeploy: Manage deployments → edit → New version |

## Stack and architecture

- **No framework, no build.** `index.html` is a single file (~250 KB): CSS in `<style>`, all app JS in the last `<script>`.
  Loads `supabase-js@2.45.4` UMD from jsDelivr and `config.js` (Supabase URL + **anon** key, which is public by design).
- Rendering: each view is a function returning an HTML string (`vHome`, `vTasks`, `vBudget`, `vGuests`, `vGifts`,
  `vIdeas`, `vVendors`, `vCalendar`, `vOptions`, `vDay`, `vInvite`, `vWishes`, `vGame`). `render()` rebuilds `#main` and restores focus.
  Hash routes: `#home #tasks #budget #pool #guests #gsum #checkin #gifts #ideas #vendors #calendar #options #day #invite #wishes #game #wall #live`.
  Main menu: home, tasks (วางแผน: tasks/budget/gifts/ideas), **guests** (แขก: people we'd like to invite `#pool`, list `#guests`, summary + caterer `#gsum`, check-in `#checkin`), vendors, invite (invite/wishes/game), calendar, options.
- `venue3d.js` is the shared 3D venue (RARIN) used by the app's vendors view (`venueCard()` in `vVendors`, mounted by `mountVenue()`; `ACT.venueZone` jumps there from the invite view) and the RSVP page.
  Each zone has a lazily built interior: "เข้าไปเดินชม" / "Walk inside" switches to a first-person view (tap the floor to walk,
  drag to look, zone chips hop between rooms). `createVenue({lang:'en'})` gives English labels.
- The "เราสองคน" page (`vUs`, `#us`) is removed from the menu (`#us` falls back to home; the function is still in the file).
  The game page `#game` (a tab under the invite menu) has the guest link and a QR code (qrcode-generator from jsDelivr, PNG download for printing).
- **Live quiz** `#live` (`vLive`/`mountLive`/`stopLive`, state `LV`, card `liveCard()` on `#game`): full-screen big screen for a Kahoot-style round. The room is server-side (RPC `game_host(ws, action, secs)` for members: open / next / reveal / end / close; `game_live(token, play)` for everyone). The room state is the `plays` record id `LIVE` and each player a `plays` record `l<play>` with `kind:'lp'`, all `pending:true` so the self-paced ranking never shows them; "open" wipes the previous round's players. Never keep live state in `settings` (the app writes settings whole). Screen: lobby (QR + joined names), question (countdown ring, answered count; auto-reveal when time is up), reveal (right answer, per-choice counts, note, top 5), podium. Controls at the bottom, Space / → = main button, 10/20/30 s per question (`ourday-live-secs`). "ซ้อมดูหน้าจอ" (`ACT.liveSim`, `LV.sim`) rehearses the same screen with 24 made-up players and sends nothing; demo mode always rehearses. Points: right = 500–1000 by speed, wrong/none = 0. `render()` skips rebuilding `#main` while `#live` is mounted (realtime would otherwise redraw it on every answer).
- Events: one delegated listener. `data-act="name"` → `ACT.name(id)`, `data-chg` → `CHG`, `data-ui="key"` → `S.ui[key]`,
  `<form data-form="name">` → `FORMS.name`. Modals/forms via `openForm({title, fields, values, onSave, onDelete, validate, mount})`.
- Guests view: one button per guest opens `guestCardModal(id, kind)` with three kinds (`GC_KIND`): invite (`sentAt`), reminder for non-responders (`remindedAt`), thank-you after the wedding (`thankedAt`, optional `settings.albumUrl`). It gives each guest a random `key`, builds the personal link (`guestCardLink`: rsvp link + `g=key` + `lang`, `to` only in demo), shares via LINE/copy, makes a 1080×1350 card image with the guest's name (`cardImage`), and has "next guest". Guest fields: `callName lang key sentAt remindedAt thankedAt plusMax arrivedAt checkedIn`.
- Settings fields added by the app: `teamToken teamNote backupKey backupAt albumUrl`.
- Card opens: the invitation calls `card_open(token,key)` (skipped when the device has an app session or `&pv=1`), which stamps `openedAt lastOpenAt opens` on the guest; the list shows "เปิดการ์ดแล้ว / ยังไม่เปิดการ์ด" and filters `unopened` / `openednoreply`.
- Guest sides have one colour each everywhere: A = rose (`--sage`), B = sage green (`--leaf`, tint `--leaf-soft`), both/missing = champagne (`--champ`, text `--champ-ink`). Helpers `sideOf(x)` (missing side → `both`), `SIDEK`, `sideLabel`, `sideShort`, `sideTag(k, short)` (`.sd` pill), `data-side="A|B|Both"` sets `--sd/--sd-bg/--sd-ink`. `sideTabs(key, cur, rows, heads, sub)` draws the side filter tabs (head counts + split bar) on `#guests` (`gside`) and `#pool` (`pside`). With "all", the guest table is grouped by side (`grpRow`); rows carry a side stripe; seating shows a legend and a per-table side mix; check-in rows show the side pill.
- `#pool` (`vPool`, collection `prospects`): shortlist before the guest list. Fields `name prio(must|want|maybe) side group plus phone notes by ok{A,B} movedAt guestId`; the proposer counts as agreed; "ย้ายเข้ารายชื่อแขก" creates the guest (`moveProspect`). Constant is `PPRIO` (`PRIO` is task priority).
- Print: `printSheet(title, html)` fills `#printArea` and prints only that (`body.printing` + `@media print`): registration list (`printRegistration`, from check-in and day view), run sheet (`printRunSheet`), caterer summary. `team/` has its own print button.
- `#wall` (`vWall`/`mountWall`): full-screen projector wall of wishes and guest photos, rotates every 9 s, new wishes jump the queue, QR to the card's `#wishes`. Opened from the wishes page and day view. Background = the couple's chibi wedding GIF (`assets/wall-chibi.webp`, animated WebP made from their GIF; `wall-chibi-still.webp` for reduced motion), full-bleed behind; every wish sits on an opaque card (`.wf-txt`), guest photos in white print frames shown whole (`object-fit:contain`, never cropped), text sizes step down for `mid`/`long`/`xlong` so nothing is cut off. "ดูตัวอย่างจอ" (`ACT.wallPreview`) opens it with `WALL_SAMPLES` (made-up wishes using `rsvp/photos/`), a badge, and prev/next buttons (`wallStep`); nothing is saved, leaving the wall ends preview.
- Expense form: "ถ่ายรูปใบเสร็จ อ่านยอดให้" uploads the photo to the attachments and reads the total and date with Tesseract.js (`tesseract.js@5.1.1` from jsDelivr, `tha+eng`, loaded on demand; `receiptGuess()`); the couple confirms before it becomes a paid installment or the agreed price.
- Offline: `sw.js` (root scope; network first for this site with a 4 s fallback to cache, cache first for jsDelivr/Google Fonts; bump `VERSION` to reset). Writes go through `sendOp`: each is kept in localStorage `ourday-pend-<ws>` until the server confirms, retried on `online` and every 20 s; network/JWT errors keep it, other errors drop it. The last data is saved to `ourday-snap` (cleared on sign-out) and used by `bootOffline()` when loading fails for network reasons. `#netpill` shows offline / pending count. `team/` caches its last sheet per token.
- Always escape user text with `esc()` when building HTML.
- Section markers in `index.html` (search for `/* ===`): constants, utils, state, calculations, render core, each view,
  modal/form infra, entity forms, actions, demo, live boot (Supabase).

### Data model (Supabase)

- `workspaces` (settings jsonb, `invite_code`, `rsvp_token`), `workspace_members` (user_id, partner `A`/`B`, email; max 2).
- `records(workspace_id, col, id, data jsonb)` — one table for every collection:
  `tasks expenses vendors guests events ideas polls memories quests answers activity wday gifts wishes plays prospects`.
  Adding a collection = add it to `COLS` in `index.html` **and** to the `col` check constraint (new migration).
- RLS: members of a workspace only (`is_member()`). RPCs: `create_workspace`, `join_workspace(code)`,
  `rotate_invite_code`, `submit_rsvp(token, payload)` (anon, used by the RSVP page; matches guests by personal `key`, then email/phone/name; caps plus-ones at `plusMax`).
  Guest-facing anon RPCs (token-checked, SECURITY DEFINER on purpose): `submit_wish`, `get_game`, `game_answer` (locks one answer, then reveals that question's answer), `submit_game`, `game_board`,
  `guest_upload_ok`, `guest_card(token,key)` (never returns email/phone), `card_open(token,key)`, `team_sheet(teamToken)`. Quiz questions live in workspace `settings.game` (`{id,q,who,choices,answer,note}`); `get_game` never sends answers, a question's answer is revealed only after the guest's answer to it is locked. An unfinished play is a `plays` record with `pending:true` (hidden from `game_board` and the app's ranking).
- Realtime on `records`, `workspaces`, `workspace_members`. Private storage buckets `files` (`<workspace_id>/...`) and `guest`
  (guest wish photos, 5 MB images only, read via signed URLs).
- Client `Store.put/del/settings` writes optimistically and queues one write per document.

### Money rules (budget) — keep these intact

- Cash remaining = total budget − **actually paid** payments.
- Committed-unpaid (agreed price minus paid) is shown separately from paid.
- Projected final = Σ max(agreed ?? estimated, paid) per expense — no double counting when status changes.
- See `expCalc()` and `budget()`.
- Each payment can carry `paidBy` (`A` `B` `Both` `fam`; falls back to the expense's `who`). The budget view's status button (`payModal`) toggles installments paid/unpaid, records a partial payment or "paid in full" (adds the remainder as a `quick:1` payment and fixes `agreed` if it was empty; "back to unpaid" removes `quick` payments). Category rows open `catBudgetForm` (± steps, delete = set to 0) and write `settings.catBudgets`.

## Working on it

- **Preview locally:** `python3 -m http.server 8000` in the repo root, open http://localhost:8000.
  Logging in hits the real database — use **"ลองดูโหมดตัวอย่าง" (demo mode)** on the login screen for UI work;
  demo data lives in `startDemo()` and is never saved.
- **Database changes:** add a new file under `supabase/migrations/` (or update `schema.sql` and apply as a new migration
  with the Supabase CLI or MCP). Run the security advisor afterwards. Never edit RLS to be looser without asking.
- **Before pushing:** run `node tests/smoke.mjs` (≈2.5 min; `node tests/smoke.mjs app` for the app only) and fix anything it lists.
  No dependencies: Node 22+ plus a local Chrome/Edge (`BROWSER=` to pick one). It parses every inline script of the app,
  `rsvp/`, `game/` and `team/`, serves the repo itself, and opens each page headless at 360, 390 and 1280px:
  login, demo mode and every app route (plus seating and the add-guest form), the invitation (EN, TH, day-of; opens the
  envelope and scrolls every page), the game (intro, countdown, projector board, a play-through) and the team sheet.
  It fails on JS exceptions, console errors, same-site 404s and sideways scroll (naming the elements that stick out).
  Requests to Supabase and Apps Script are blocked, so it can never touch real data. Add new routes to `APP_ROUTES`.
  Still look at new UI yourself; the test catches breakage, not ugliness.
- Commit to `main` only when asked; it deploys straight to the live site.

## Design system

"Blush & cocoa" wedding theme in the app. The guest pages `rsvp/` and `game/` use the "Everlasting Love · Burgundy Wine" palette (Dec 2026, see `PRODUCT.md`): shared tokens `--wine --burgundy --rose-red --gold --nude --blush --ivory --cocoa --border --muted` plus spacing `--sp-1..8`, radius `--r-sm/--r/--r-lg/--r-pill`, `--shadow-sm/--shadow/--shadow-lg/--shadow-cta`, `--dur-1..3`, `--btn-h`; the older names (`--rose-deep` = burgundy, `--rose-deeper` = wine, `--sage*` = gold) are aliases.

> The guest invitation (`rsvp/`) has its own "Everlasting Love" stylesheet (see the rsvp row above and `PRODUCT.md`). Rose art lives in `rsvp/img/`
> (`roses-tl/br.webp` hero corners with `mix-blend-mode:multiply`; `scene.jpg` + `card.webp` only feed the story card `drawStory`). The roses, petals, bouquet, heart, gift and envelope seal were gradient-mapped from the couple's pink watercolours into wine/burgundy (petal-2 rose red, petal-3 blush), the bow and ribbon into champagne gold; `deco/sparkle.svg`, `deco/star.svg`, `deco/corner.svg` (RSVP card corners) and `deco/divider.svg` (section and thank-you dividers) are drawn gold accents (success sparkles `.sparks`, game streak chip and answer burst). `rose.webp`, `rose-head.webp` and `petal-1..3.webp` are cut from their watercolour
> rose sheet: the opening loader (0–100% ring around the rose, first open per session only, inline script right after `<body>`),
> the falling petals and the rose on the closing page. `rsvp/img/deco/*.webp` (transparent, cut from the couple's second watercolour
> sheet; its N&M monogram is not used, wrong initials): invitation = `bow` tied on the RSVP card (`.card-bow`), `rings` above the
> schedule heading (`.sec-art`), `bouquet` on the closing page, `envelope` in the wishes thank-you (`.ty-env`); game (`DECO`, `deco()`)
> = `bow` behind the welcome seal and drawn on the score card, `gift` on the prize card, `hourglass` on the waiting screen, `heart` on
> a right answer, `trophy` (≥70% or top 3) / `bouquet` on the result, `envelope` on the share panel, `trophy` on the projector board.
> `ribbon.webp` is cut but not used yet. Song = official YouTube video via the IFrame API (`config.musicYouTube`), player kept visible.

- **Palette:** Ivory `#FBF7F1` (background), Warm Cream `#F4EADF`, Blush `#EBC9C7`, Dusty Rose `#C98F91`,
  Champagne Gold `#C7A46A`, Sage `#A8B5A0`, Cocoa `#5B4944` (text), Soft Taupe `#B9AAA0`.
- **Token names are historical:** in the app, `--sage*` is the *primary accent* and holds a deepened dusty rose
  (`--sage:#9E6266`, dark enough for white text); real sage green is `--leaf` / `--leaf-ink`. Also `--rose`, `--champ`,
  `--blush`, `--taupe`, `--gold-ink`. Tokens are in `:root`, with dark-mode overrides under `prefers-color-scheme`
  and `[data-theme]`. The game page uses the same ivory invitation look as `rsvp/`.
- **Fonts:** `--f-display` **Playfair Display** with **Taviraj** as its Thai partner (looped high-contrast serif, headings
  and big numbers), `--f-body` **IBM Plex Sans Thai Looped** (body, weight 400), `--f-script` **Allura** for couple names
  with **Charmonman** as the Thai fallback (keep line-height ≥ 1.5 so Thai marks don't collide). Same three variables in
  the app, `rsvp/` and `game/`. Don't fake-italicise Thai.
- **Type scale:** hero 48px, couple names 54px, page heading 32px, section 24px, body 16px (weight 400), caption 13px,
  button 15px.
- **Signature elements:** watercolor rose corners (`assets/florals.svg`, mirrored `florals-r.svg`, used via `--florals`),
  cream arch-shaped countdown, couple monogram in the sidebar, calendar-tile dates, pill buttons with solid rose primary.
- **Phone layer:** frosted top/tab bars, floating **+** quick-add (`ACT.fab`), header action rows scroll sideways with the
  primary button first, tables become cards under 640px (`table.rt` + `data-l` labels).
- Do **not** add letter-spacing or uppercase to Thai text.

## Auth notes / known limits

- Login: email + password (default) or email magic link. Supabase's built-in email is rate-limited (a few per hour);
  a custom SMTP would lift it. Changing "Confirm email" or other auth security settings is the owner's call.
- iPhone home-screen app keeps a separate session from Safari, so magic links don't land in it; use Safari or password.
- Free plan pauses the project after 7 days without traffic (data kept; restore from dashboard).

## Open ideas (not built)

Google Calendar invites for guests (`apps-script/` ready, needs owner's Google account), what-if budget scenarios saved
for later, automated reminders / weekly digest, receipt OCR, export to PDF, Google Maps extras on the RSVP page.

## Owner preferences

- Moth communicates in Thai; reply in Thai unless asked otherwise.
- Keep everything usable on a phone first.
