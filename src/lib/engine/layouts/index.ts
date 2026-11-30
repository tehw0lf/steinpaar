import { EngineError, type Layout } from "../types.ts";
import { bruecke } from "./bruecke.ts";
import { festung } from "./festung.ts";
import { garten } from "./garten.ts";
import { hof } from "./hof.ts";
import { inseln } from "./inseln.ts";
import { kreuz } from "./kreuz.ts";
import { pagode } from "./pagode.ts";
import { teich } from "./teich.ts";
import { terrassen } from "./terrassen.ts";

/**
 * Reihenfolge der Brettwahl: erst die sechs Bretter der Kampagne (welches Kapitel
 * welches nutzt, steht im Katalog), dann die für freies Spiel und Zen.
 */
export const LAYOUTS: readonly Layout[] = [
  garten,
  pagode,
  bruecke,
  terrassen,
  hof,
  festung,
  teich,
  kreuz,
  inseln,
];

export function getLayout(id: string): Layout {
  const layout = LAYOUTS.find((l) => l.id === id);
  if (!layout) throw new EngineError("invalidLayout", `Unknown layout: ${id}`);
  return layout;
}
