# Steinpaar

Mahjong-Solitaire as a PWA: free, no ads, no purchases, playable offline.

Remove all tiles in matching pairs. A tile is free when nothing lies on it and its
left or right side is open. Flowers match any flower, seasons match any season.
The game never points out the matching partner of a tile.

Every deal can be solved, but not every order of moves leads there.

## Levels, helps and stars

| | Easy | Medium | Hard |
|---|---|---|---|
| Hint / Undo / Peek / Shuffle | 3 / 5 / 3 / 1 | 2 / 3 / 2 / 1 | 1 / 1 / 1 / 0 |
| Target time | 5:36 | 4:48 | 4:00 |
| Slips allowed for 3 stars | 8 | 5 | 3 |

- **Hint** marks a free pair, **Undo** takes the last pair back, **Peek** shows
  what lies under a tile for three seconds, **Shuffle** redistributes the
  remaining tiles solvably.
- The game ends when no free pair is left and neither undo nor shuffle can help.
  Shuffling cannot help when the remaining shape itself cannot be cleared.
- One star for clearing the board, a second one for the target time with at most
  one help, a third one without any help and within the slip limit. A second try
  at the same deal earns two stars at most.
- No tile is dimmed or highlighted to show whether it is free.

## Status

One layout ("Pagode", 96 tiles), German and English, light and dark theme.
The running game is stored on the device only.

Planned: level map and progression with unlocks, more layouts and modes, and an
optional save file that survives clearing the site data.

## Development

```bash
npm ci
npm run dev       # dev server
npm run lint      # ESLint and svelte-check
npm test          # engine and adapter tests (Node >= 22.6)
npm run build     # production build with service worker in dist/
npm run e2e       # Playwright, phone viewport (once: npx playwright install chromium)
```

## License

MIT
