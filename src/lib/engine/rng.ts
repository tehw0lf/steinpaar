/** mulberry32 – kleiner, schneller, deterministischer PRNG.
 *  Gibt [Zufallszahl 0..1, nächster Seed] zurück, damit die Engine pur bleibt. */
export function nextRand(seed: number): [number, number] {
  const t = (seed + 0x6d2b79f5) | 0;
  let x = t;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return [((x ^ (x >>> 14)) >>> 0) / 4294967296, t];
}

/** Zustandsbehafteter Helfer für Abläufe, die viele Zufallszahlen brauchen. */
export function createRandom(seed: number) {
  let state = seed | 0;
  const next = (): number => {
    const [value, following] = nextRand(state);
    state = following;
    return value;
  };
  const int = (bound: number): number => Math.floor(next() * bound);
  /** Fisher-Yates, verändert das Array und gibt es zurück. */
  const shuffle = <T>(items: T[]): T[] => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
  return { next, int, shuffle };
}
