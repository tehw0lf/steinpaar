/**
 * Farbe der Steinfläche je nach Abstand zur obersten Ebene des Bretts. Sie zeigt
 * nur die Höhe, nie ob ein Stein frei ist.
 */
export const TOP_FACE = "#fdf8e8";
const SHADE = "#8a7a50";
/** Anteil der Schattenfarbe je Ebene nach unten */
const STEP = 0.08;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function faceColor(depth: number): string {
  const top = channels(TOP_FACE);
  const shade = channels(SHADE);
  const mixed = top.map((value, i) => Math.round(value + (shade[i] - value) * depth * STEP));
  return "#" + mixed.map((value) => value.toString(16).padStart(2, "0")).join("");
}
