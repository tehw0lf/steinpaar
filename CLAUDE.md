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
  are never dimmed.
- Shuffle is never earned as a bonus; it comes from the level budget only.
- Player data stays on the device. No server, no database, no tracking.
- Own tile art and own layouts; nothing copied from existing mahjong games.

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
- `status.ts` decides between playing, stuck, won and lost.
- `src/lib/progression/` – level table and scoring, pure and derived from the
  state. Saved games store difficulty and budget, so tuning the table does not
  break them. Par time and slip limit are read from the table.
- `src/lib/adapter/local.ts` – runs the engine in the browser, keeps the clock
  and autosaves. Storage may be unavailable; the game must keep working then.
  A change of the save format needs a migration and a test for the old one.
- The engine is language-free: `EngineError` carries a stable code that
  `i18n.ts` translates. A test asserts every code exists in every language.

## Adding a layout

Add a file in `src/lib/engine/layouts/` (coordinates in half tiles, see
`block.ts`) and register it in `index.ts`. Tests check every registered layout for
overlaps, support, even tile count and solvability. Keep tiles at least 40 px wide
on a 412 px viewport.

## Security headers

`security-headers.conf` allows scripts from `'self'` only. No inline scripts, no
third-party scripts, no `{@html}`.
