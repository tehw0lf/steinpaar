# Steinpaar

Mahjong-Solitaire as a PWA: free, no ads, no purchases, playable offline.

Remove all tiles in matching pairs. A tile is free when nothing lies on it and its
left or right side is open. Flowers match any flower, seasons match any season.
The game never points out the matching partner of a tile.

Every deal can be solved, but not every order of moves leads there.

## Status

Playable: one layout ("Pagode", 96 tiles), German and English, light and dark theme.
The running game is stored on the device only.

Planned: limited resources (hint, undo, peek, shuffle), stars and level
progression with unlocks, more layouts and modes, and an optional save file that
survives clearing the site data.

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
