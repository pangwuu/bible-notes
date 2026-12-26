# Bible Notes — Design System

This file is the single source of truth for visual decisions. The tokens are implemented in `src/constants/theme.ts`. Read it before building any screen. Do not invent colors, spacing, or component styles outside what's defined here — if something isn't covered, flag it rather than guessing.

## Philosophy

Dark theme, warm rather than cold. The subject matter is a personal study journal — closer to reading by a desk lamp at night than to a productivity dashboard — so the background carries a warm undertone instead of the flat near-black most AI-generated dark UIs default to.

Color is functional, not decorative. Every accent in this app already has a real-world referent: the Swedish Method's own sections (Key Idea, Question, Application) give three of the four accent colors their meaning. Nothing is colored "because it needed a color."

## Do not do this (anti-patterns to actively avoid)

These are the tells of ungrounded, templated AI output. Treat this list as a checklist to fail on purpose:
- No near-black (`#0B0B0B` / `#111111`) background with a single bright acid-green or vermilion accent.
- No `#D97757` or near-terracotta accent — it's a well-known AI-tool default, not a choice made for this app.
- No identical rounded cards everywhere with the same soft `rgba(0,0,0,.1)` drop shadow. Radius and elevation carry meaning here — see Components below.
- No ALL-CAPS tracked-out eyebrow labels above headings.
- No middle-dot-joined meta strings (`John 3:16 · 2 notes · 3 tags`) — use real separators (line breaks, icons) instead.
- No arrow (→) appended to button or link text.
- No numbered `01 / 02 / 03` markers unless the content is an actual sequence (it mostly isn't here).
- No monospace font for small labels — nothing in this app is code or data-table content.

## Color

| Token | Hex | Role | Why |
|---|---|---|---|
| `bg.base` | `#1A1816` | App background | Warm charcoal-brown, not blue-black — evokes a leather journal cover / desk under lamp light, not a "tech" dark mode |
| `bg.surface` | `#242019` | Cards, sheets, modals, input fields | One step up from base; distinguishes "a surface" from "the void behind it" |
| `bg.surfaceRaised` | `#2E2921` | Active/pressed surface, bottom sheets | For elevation that needs to read clearly above `surface` |
| `text.primary` | `#EDE7DD` | Body text, headings | Warm parchment white, not pure `#FFFFFF` — softer on the eyes for long reading sessions |
| `text.secondary` | `#A39C8E` | Metadata, timestamps, placeholder text | Desaturated version of primary, same warm family |
| `text.disabled` | `#6B655A` | Disabled controls | |
| `border.hairline` | `#332E27` | Dividers, input outlines | Barely-there, warm-toned, not grey |
| `accent.keyIdea` | `#E3A53D` | Key Idea headers, related UI | Amber/gold = illumination, matching the section's light bulb icon |
| `accent.question` | `#5B93C4` | Question headers, related UI | Cool blue = inquiry, clarity — deliberately the coolest accent in an otherwise warm palette, so questions visually stand apart from the rest |
| `accent.application` | `#7BA05B` | Application headers, related UI | Sage green = growth, action |
| `accent.social` | `#B4789E` | Friends, friend requests, overlap badges, notifications | Dusty plum — warm and human, but clearly distinct from the three study accents so "a person did something" never gets confused with "a note category" |
| `accent.danger` | `#C4664F` | Destructive actions only (delete note, remove friend) | Muted brick red, not a bright alert red — stays inside the warm palette even as a warning |

Accent colors are used for: icons, small badges/pills, the active tab indicator, and the thin spine down the left edge of note cards, split in proportion to how much was written in each section. They are never used as large background fills — a whole screen or card tinted gold/blue/green would fight the calm, warm base palette.

## Typography

Two-family system, each with a real job:

- **Serif — reading content.** Passage text and note body content. Bible reading has a print tradition; serif at a slightly increased line-height (1.5) makes long passages and reflective writing comfortable. Use `Source Serif Pro` (bundle via `expo-font`) with system serif as fallback. This is the default; readers can choose the system sans, another size and tighter or looser lines in Settings, so build reading text from `src/constants/noteProse.ts` or `useScriptureTypeface`, not fixed numbers.
- **Sans — UI chrome.** Navigation, buttons, tab labels, tags, section headers, metadata. Use the system font (`San Francisco` / `Roboto`) — no bundling needed, and it keeps native platform conventions for anything interactive.

Type scale (sans, for UI; serif inherits the same sizes for body/passage text):

| Style | Size | Weight | Use |
|---|---|---|---|
| `display` | 28 | 600 | Screen titles (Dashboard, Note detail passage ref) |
| `title` | 20 | 600 | Card titles, modal headers |
| `body` | 16 | 400 | Note content, passage text (serif) |
| `label` | 14 | 500 | Buttons, tab labels, form labels |
| `caption` | 12 | 400 | Timestamps, tag chips, metadata |

Sentence case everywhere — headings, buttons, labels. No all-caps.

## Spacing & layout

4px base unit. All padding/margin values are multiples of 4: `4, 8, 12, 16, 24, 32, 48`.

- Screen horizontal padding: `16`
- Space between unrelated sections: `24`
- Space between related elements (label + input): `8`

Line length for passage/note reading content: cap at ~65-70 characters wide on tablet; on phone the screen width is the natural cap, so no action needed there.

## Components (React Native Paper + StyleSheet)

Radius and elevation are used to distinguish *what kind of thing* something is, not applied uniformly:

- **Readable content** (note cards, passage text blocks): `borderRadius: 4`, no shadow — a hairline `border.hairline` border only. These are things you read, so they stay quiet and flat.
- **Interactive controls** (buttons, chips, the passage-picker's book/chapter tiles, the overlap badge pill): `borderRadius: 8`, no shadow either — differentiate by fill color (accent tokens) and a slight `bg.surfaceRaised` treatment on press, not by drop shadow. Shadows read poorly on dark backgrounds and are a common AI-generated tell; use color and border changes for state instead.
- **Modals / bottom sheets** (passage picker, note editor's tag input): `borderRadius: 16` at the top corners only, `bg.surfaceRaised` background — the one place a heavier surface is justified, since it's temporarily covering the screen.

FAB (new note button): filled `accent.keyIdea`, since starting a new note is fundamentally "capturing an idea."

### Editor screen — model: Day One
Large, unbordered text area. Template section headers render as an icon and a small `caption`-style label in the section's accent color, sitting quietly above each section — metadata-weight, not heading-weight. No visible input borders; only a hairline divider between sections.

Formatting buttons (web) appear in the label row of the section being written in. Every target is 44×44. A row at least 560 wide shows every button, grouped headings, then bold/italic/quote, then lists and indents. A narrower row holds at most five: text style (`Aa`), bulleted list, numbered list, decrease indent, increase indent. There, headings, bold, italic and quote sit in a panel behind `Aa`. The label row is always 44 tall, so tapping into a section never moves its text.

On tablets and laptops (window at least 720 wide, screen at least 600 on its short side) the passage sits in its own pane left of the note, split evenly until the divider is dragged. The verse bar docks inside the Bible pane so it never covers the note. Content in each pane is capped at the reading width. The header button that switches to stacked and back draws the layout it leads to, and is hidden where only stacked fits. The Notes tab has the same button, with its own remembered choice.

### Passage picker — model: YouVersion
Drill-down flow, not nested dropdowns: a searchable book list whose chapters open inline as a tile grid, then a verse grid where the first tap sets the start of the range and the second sets the end. It all happens in one bottom sheet, not stacked pickers. Chosen passages collect in a list where they can be reordered, edited or removed before Done.

### Friends / overlap badge — model: Letterboxd
The "friend also noted this passage" badge is a small pill: circular avatar + one line of text, `accent.social` colored border. Tapping it opens the friend's note. It sits inline near the passage, never as a modal or full-width banner. Same treatment for the notification list rows — compact, avatar-led, one line, no card chrome.
