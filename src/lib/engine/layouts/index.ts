import { EngineError, type Layout } from "../types.ts";
import { bruecke } from "./bruecke.ts";
import { festung } from "./festung.ts";
import { garten } from "./garten.ts";
import { hof } from "./hof.ts";
import { pagode } from "./pagode.ts";
import { terrassen } from "./terrassen.ts";

/** Reihenfolge = Kapitel 1 bis 6 */
export const LAYOUTS: readonly Layout[] = [garten, pagode, bruecke, terrassen, hof, festung];

export function getLayout(id: string): Layout {
  const layout = LAYOUTS.find((l) => l.id === id);
  if (!layout) throw new EngineError("invalidLayout", `Unknown layout: ${id}`);
  return layout;
}
