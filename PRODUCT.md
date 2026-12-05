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
- Personal links: `?k` token, `?g` guest key, `?to` name, `?lang`, `?pv` preview, `?day` day-of preview.
- Data contracts: `submit_rsvp`, `submit_wish`, `guest_card`, `card_open` RPCs and the Apps Script sheet. Field names and validation stay the same.
- Hosting is GitHub Pages with no build step and no new dependencies.
- The couple's real data lives in production; preview and tests never send anything.

## Invitation design direction: "Everlasting Love"

Elegant romantic, romantic vintage luxury, premium editorial. No mascots.

- Palette: Ivory `#FBF7F1` background, Cream `#F4E4D6` secondary surfaces, Blush `#EBC9C7`, Dusty Rose `#C98F91` primary action, Champagne Gold `#C7A46A` accents, Sage `#A8B5A0` decorative, Cocoa `#5B4944` text, White `#FFFFFF`.
- Type: Playfair Display for English headings, Allura for names and decorative script (Charmonman for Thai script), Prompt for Thai content and all UI.
- Materials: ivory paper, gold hairlines, a rose wax seal, watercolour roses used sparingly.
- No heavy gradients, saturated colours or heavy shadows. Motion is subtle and honours reduced motion.
