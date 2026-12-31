# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

**Pre-commit validation:**
```bash
npm run lint && npm test && npm run build && npm run e2e
```

**Every PR:** bump the version in `package.json` and update `package-lock.json`.

## Product rules

- Free, no ads, no in-game purchases. Progression is earned, never bought.
- No free help: selecting a tile never highlights its partner, and blocked tiles
  are never dimmed. The shade of a tile face shows its level only
  (`components/depth.ts`), never whether it is free.
- Shuffle is never earned as a bonus; it comes from the level budget only.
- Player data stays on the device. No server, no database, no tracking.
- Own tile art and own layouts; nothing copied from existing mahjong games.

## Screens

The start screen has four buttons and fits a 320 × 640 viewport without
scrolling; new entries go into Levels, Modes or Settings. The level list shows
unlocked levels only, plus one line for the next locked chapter.

## Architecture

The UI changes a game only through the `GameAdapter` interface. It reads
`GameState` and uses the pure engine and progression helpers to display it.

- `src/lib/engine/` – pure reducer: no DOM, no timers, deterministic by seed.
  `rules.ts` (`isFree`) and `tiles.ts` (`matches`) are the only source of truth
  for legality; engine, generator and UI derive from them.
- `generator.ts` clears the empty shape in free pairs first and assigns faces to
  those pairs, so the removal order is a valid solution. `difficulty` (0–1) puts
  matching tiles on top of each other. **Bump `GENERATOR_VERSION` whenever the
  same seed yields a different deal** (including a changed layout): saved games
  are replayed from their start values and actions, and are discarded on a
  version mismatch. `tests/generator.test.ts` pins deals for fixed seeds.
- The engine has no clock: every action carries `at`, the milliseconds played.
  A time attack game carries its `clock` values; remaining time follows from them,
  the history, the slips and `at`. The engine ends a game when an action leaves no
  time and checks `timeUp` itself; `local.ts` only sets the alarm that sends it.
- `status.ts` decides between playing, stuck, won and lost.
- Modes: `GameMode` in `catalog.ts`, what is open in `progression/modes.ts`.
  Mode rules such as the endless undo of Zen are derived from the mode when a
  game is started or replayed. Only campaign games take bonuses and earn XP.
- `src/lib/progression/` – pure: `catalog.ts` (campaign as data), `levels.ts`
  (free play), `profile.ts` (unlocks, XP, bonuses), `scoring.ts`. Saved games
  store difficulty and budget, so tuning does not break them. Par time and slip
  limit are read from the tables.
- `src/lib/storage/` – one document holds profile and running game, so a bonus
  leaves the inventory in the same write that uses it. Progress is never dropped
  silently: an unreadable document is backed up, a newer schema is not written.
  Validate everything read from storage in `schema.ts`.
  Schema history: 1 until 0.1.8; 2 until 0.1.10 adds the board of free play and
  Zen; 3 until 0.1.11 adds the Daily record; 4 adds the time attack bests.
  `upgrade` brings older saves and backup files up to date.
- `transfer.ts` – the backup file. Treat an imported file as untrusted: size
  limit, kind, checksum and `readProfile`. Only mark progress as saved once the
  file has actually left the app.
- `src/lib/adapter/local.ts` – runs the engine in the browser, keeps the clock,
  autosaves and books each campaign win exactly once. Storage may be unavailable;
  the game must keep working then. A change of the save format needs a migration
  and a test for the old one.
- The engine is language-free: `EngineError` carries a stable code that
  `i18n.ts` translates. A test asserts every code exists in every language.

## Daily

`progression/daily.ts` derives board and seed from the local date. `ROTATION` is
its own fixed list: adding a board must not change any day. Changing the list, the
level or the hash changes the current day for players on different versions. The
attempt is marked on the first action (`ranked` in the saved game) and booked
once by `solveDaily`.

## Adding a layout

Add a file in `src/lib/engine/layouts/` (coordinates in half tiles, see
`block.ts`) and register it in `index.ts`. Tests check every registered layout for
overlaps, support, even tile count and solvability; pin a deal for it in
`tests/generator.test.ts`. At most 7 tiles wide and 9 high, so tiles stay at least
40 px wide on a 360 × 740 viewport.

After changing a layout or the catalog run `node --experimental-strip-types
tools/calibrate.ts`: a simple strategy without helps must win at least 25 % of
the deals of every level, and of every board on every difficulty of free play
(`tests/calibration.test.ts`). Time attack is checked the same way at an assumed
5 s per pair. A board no chapter uses is open from the start.

## Sound

`sounds.ts` maps engine events to tones and vibration; the engine knows nothing
about it. Tones are synthesised with the Web Audio API, no audio files. The audio
context is created with the first tone, inside the gesture that caused it.
Missing support must never break the game.

## Cosmetics

`progression/cosmetics.ts` derives unlocks from the profile; only the wish is
stored in the settings, and `wearable` decides what shows. Colours are CSS
variables in `app.css` (`data-table`, `data-tile-back` on `<html>`), the default
has no rule. While the winter design is on it decides the table. A test checks
the contrast of every table and edge colour in both themes.

## Season

`season.ts` decides when the winter design shows; `data-season="winter"` on
`<html>` switches the CSS variables. Keep it purely visual: tile faces stay as
they are, the snow stays behind the board and catches no taps, and motion respects
`prefers-reduced-motion`. A test checks the contrast of both winter palettes.

End-to-end tests import `test` from `e2e/test.ts`, which fixes the date outside
the season so they behave the same all year.

## Updates and licences

The service worker waits (`registerType: "prompt"`). `update.ts` reloads only
after the player asked for it, also when a second tab switched the version.

Vite writes `licenses.txt` for the bundled packages; `tools/vite-licenses.ts`
appends the Workbox runtime of the service worker. A browser test compares the
list with the built runtime. Rerun `tools/screenshots.ts` after visible changes
to the start screen or the board.

## Security headers

`security-headers.conf` allows scripts from `'self'` only. No inline scripts, no
third-party scripts, no `{@html}`.
