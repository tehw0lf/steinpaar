# Steinpaar

Mahjong-Solitaire as a PWA: free, no ads, no purchases, playable offline.

Remove all tiles in matching pairs. A tile is free when nothing lies on it and its
left or right side is open. Flowers match any flower, seasons match any season.
The game never points out the matching partner of a tile.

Every deal can be solved, but not every order of moves leads there.

## Screens

The start screen has four buttons: **Play** resumes the running game or starts
the next level, **Levels** lists the unlocked levels and the next goal, **Modes**
holds Daily, free play, Zen and time attack, and **Settings** holds sound, design,
language, appearance, backup and the legal links.

## Campaign

Six chapters of ten levels, each chapter with its own layout of 72 to 144 tiles.
Every start deals the tiles anew. Within a chapter a win opens the next level;
chapters open with the total number of stars.

| Chapter | Garden | Pagoda | Bridge | Terraces | Courtyard | Fortress |
|---|---|---|---|---|---|---|
| Tiles | 72 | 96 | 108 | 120 | 132 | 144 |
| Stars to open | 0 | 15 | 34 | 57 | 84 | 115 |
| Hint / Undo / Peek / Shuffle | 3/5/3/1 | 3/4/2/1 | 2/3/2/1 | 2/2/2/1 | 1/2/1/0 | 1/1/1/0 |
| Target time per pair | 7 s | 6.5 s | 6 s | 5.5 s | 5.5 s | 5 s |
| Slips allowed for 3 stars | 8 | 7 | 6 | 5 | 4 | 3 |

- **XP** per win; replaying a level earns less each time unless you gain new stars.
- **Bonus helps** (hint, undo, peek; at most three of each) come with every player
  level and with the first three-star win of a level. They can be used once the
  level's budget is empty, which limits that game to one star. Shuffle is never a
  bonus. Nothing is random and nothing can be bought.
- **Free play** (easy, medium, hard) is practice without progress.
- **Zen** has no clock, stars or XP, and undo is unlimited, so a game only ends
  when it is cleared or given up. The other helps come from the budget of the
  chosen difficulty.
- Free play and Zen run on a board of your choice: Garden, Pagoda, Pond (76
  tiles), Cross and Islands (72 each) from the start, the other campaign boards
  once their chapter is open.

## Daily

From chapter 2 on there is one board per calendar day, the same on every device,
on medium difficulty. Only the first attempt counts, starting with its first move;
after that the day's board is practice. Solving it on consecutive days builds a
streak. It earns no XP and no bonuses. The date comes from the device clock; no
server is involved. The installed app has a shortcut to it.

## Time attack

From chapter 3 on: pick an open board and clear it against a countdown that starts
at 1:30. Every pair adds 4 s, every slip costs 3 s, and undo takes the credit of
its pair back. Helps come from the medium budget. The clock stops while the board
is hidden. The best remaining time is kept per board; a retry of the same deal
does not count. No XP and no bonuses.

## Helps and stars

- **Hint** marks a free pair, **Undo** takes the last pair back, **Peek** shows
  what lies under a tile for three seconds, **Shuffle** redistributes the
  remaining tiles solvably.
- The game ends when no free pair is left and neither undo nor shuffle can help.
  Shuffling cannot help when the remaining shape itself cannot be cleared.
- One star for clearing the board, a second one for the target time with at most
  one help, a third one without any help and within the slip limit. A second try
  at the same deal earns two stars at most.
- No tile is dimmed or highlighted to show whether it is free.

## Appearance

Table colours and tile edge colours are unlocked by playing: the second of each
at player level 3, the third at level 6, the fourth with all 30 stars of chapter 2.
Tile faces never change. Pick them under "Appearance" in the settings.

## Christmas design

From the first Advent Sunday through 6 January the app dresses up for winter:
snow, a string of lights, icy tile edges and a short shower after a win. It can be
switched off in the settings, and follows the light and dark theme. Tile faces never
change.

## Sound

Short tones, synthesised in the app, answer pairs, slips, helps and the end of a
game; phones also vibrate briefly on a pair or a slip. Both are on by default and
can be switched off together in the settings.

## Backup

Progress lives on the device only. Under "Backup" in the settings it can be saved as a file and
loaded again, for example after deleting the site data or on another device. A
running game is not part of the file, and loading one replaces the progress after
a confirmation. The start screen reminds you when new progress has not been saved for two
weeks. The checksum detects damaged files; it is no protection against editing
your own progress.

## Installing and updates

The installed app offers a shortcut to resume the running game. A new version is
announced outside a game and loaded only when you ask for it; during a game a dot
on the menu button is the only sign. The licences of the bundled libraries are
linked at the bottom of the settings, next to the imprint and privacy policy
pages.

## Status

German and English, light and dark theme. Progress and the running game are
stored on the device only.


## Development

```bash
npm ci
npm run dev       # dev server
npm run lint      # ESLint and svelte-check
npm test          # engine and adapter tests (Node >= 22.6)
npm run build     # production build with service worker in dist/
npm run e2e       # Playwright, phone viewport (once: npx playwright install chromium)
```

The screenshots of the web app manifest come from the running app: start
`npm run preview` after a build, then run

```bash
node --experimental-strip-types tools/screenshots.ts
```

## License

MIT
