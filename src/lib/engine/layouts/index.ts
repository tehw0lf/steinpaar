import { EngineError, type Layout } from "../types.ts";
import { pagode } from "./pagode.ts";

export const LAYOUTS: readonly Layout[] = [pagode];

export function getLayout(id: string): Layout {
  const layout = LAYOUTS.find((l) => l.id === id);
  if (!layout) throw new EngineError("invalidLayout", `Unknown layout: ${id}`);
  return layout;
}
