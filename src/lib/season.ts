/** Wann das Weihnachtsdesign erscheint: vom 1. Advent bis einschließlich 6. Januar. */

/** Der erste Advent ist der Sonntag zwischen dem 27. November und dem 3. Dezember. */
export function firstAdvent(year: number): Date {
  const earliest = new Date(year, 10, 27);
  return new Date(year, 10, 27 + ((7 - earliest.getDay()) % 7));
}

/** Nach Ortszeit des Geräts. */
export function isFestive(now: Date): boolean {
  if (now.getMonth() === 0) return now.getDate() <= 6;
  return now >= firstAdvent(now.getFullYear());
}
