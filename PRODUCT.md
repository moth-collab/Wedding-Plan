# PRODUCT

## What it is

OUR DAY is a wedding planner for one couple (Moth and Mon, wedding 27 October 2027 at RARIN, Bangkok) and the guest-facing pages that come with it:

- `index.html`: the couple's private planning app (Thai UI, login required).
- `rsvp/`: the digital wedding invitation each guest opens from a personal link. Guests reply (RSVP), leave wishes and photos, find the venue and the schedule.
- `game/`: a quiz guests play on the day. `team/`: a read-only run sheet for helpers.

## Who uses the invitation

Guests of every age, from friends in their twenties to parents and grandparents. Most open it on a phone from a LINE message, often more than once (first to reply, again on the day for directions). English by default, Thai with one tap. Many older guests read Thai only and need large type, big touch targets and plain wording.

## What success looks like

1. The guest feels they opened a luxury physical invitation, not a website.
2. The guest replies without help: attendance, how many people, food needs, contact.
3. On the day, the guest finds the place, the time and the check-in QR in seconds.

## Product truth to keep

- All content is config-driven (`rsvp/config.js`); nothing is invented (no fake places, photos or answers).
- Personal links: short `moth-mon/?<code>` (Thai preview in the chat) and `moth-mon/en/?<code>` (English); they open `rsvp/?i=<code>`. Long links (`?k` token, `?g` guest key) keep working. Also `?to` name, `?lang`, `?pv` preview, `?day` day-of preview.
- Data contracts: `submit_rsvp`, `submit_wish`, `guest_card`, `card_open` RPCs and the Apps Script sheet. Field names and validation stay the same.
- Hosting is GitHub Pages with no build step and no new dependencies.
- The couple's real data lives in production; preview and tests never send anything.

## Invitation design direction: "Everlasting Love"

Burgundy Wine × luxury minimal × soft elegant motion (Dec 2026). Romantic botanical, premium editorial. No mascots.

- Palette (tokens in `:root` of `rsvp/` and `game/`): Wine `#5B1725`, Burgundy `#7D2638` primary actions, Rose Red `#A34D5B` accent, Champagne Gold `#C7A46A` hairlines and details (sparingly), Dusty Nude `#D8B6A5`, Blush `#E9D9D0`, Rose ivory `#FAF1EE` main background (warmed from #FBF7F1 in Dec 2026; tone sections `--cream` #F4E1DC), White `#FFFFFF` surfaces, Dark Cocoa `#39252A` text, Border `#E4D3C5`, Muted `#8A716B` (decorative only; secondary text uses `#6E5852` for contrast).
- Type (Dec 2026, one set on every page): Cormorant Garamond with Trirong for Thai (headings, phrases, dates), Lato with Sarabun for Thai (body and UI), Allura with Charm for Thai (the couple's names and signed lines). Both languages must read equally smoothly: a line that is in the serif in one language is in the serif in the other, and lines break between phrases.
- The couple's app, the team sheet and the registration desk use the same palette and materials (Dec 2026), so every link reads as one set.
- Materials: ivory paper, gold hairlines, a wine wax seal, watercolour burgundy and blush roses used sparingly, a champagne-gold ribbon. The opening envelope sits in a wine room with a gold frame line; the rest of the page is ivory.
- No heavy gradients, saturated colours or heavy shadows. Motion is subtle and honours reduced motion.
