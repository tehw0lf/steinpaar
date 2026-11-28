import { BONUS_NUMBERS, DRAGONS, RANKS, SUITS, WINDS, type Face } from "./types.ts";

/** Blumen passen untereinander, Jahreszeiten ebenso; alle anderen nur zum gleichen Motiv. */
export function matchKey(face: Face): string {
  if (face.startsWith("flower-")) return "flower";
  if (face.startsWith("season-")) return "season";
  return face;
}

export function matches(a: Face, b: Face): boolean {
  return matchKey(a) === matchKey(b);
}

const PLAIN_FACES: readonly Face[] = [
  ...SUITS.flatMap((suit) => RANKS.map((rank): Face => `${suit}-${rank}`)),
  ...WINDS.map((wind): Face => `wind-${wind}`),
  ...DRAGONS.map((dragon): Face => `dragon-${dragon}`),
];

/**
 * Der Satz aus 144 Steinen als 36 Gruppen mit je zwei passenden Paaren:
 * 34 Motive je viermal, dazu die 4 Blumen und die 4 Jahreszeiten.
 */
export function tileGroups(): [[Face, Face], [Face, Face]][] {
  const plain = PLAIN_FACES.map((face): [[Face, Face], [Face, Face]] => [
    [face, face],
    [face, face],
  ]);
  const bonus = (["flower", "season"] as const).map((kind): [[Face, Face], [Face, Face]] => {
    const [a, b, c, d] = BONUS_NUMBERS.map((n): Face => `${kind}-${n}`);
    return [
      [a, b],
      [c, d],
    ];
  });
  return [...plain, ...bonus];
}
