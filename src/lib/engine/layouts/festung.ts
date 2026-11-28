import type { Layout, Pos } from "../types.ts";
import { block } from "./block.ts";

/** Drei breite Ebenen mit zwei Toren im Dach, der volle Satz aus 144 Steinen. */
const gate = (p: Pos) => p.x === 6 && (p.y === 6 || p.y === 10);

export const festung: Layout = {
  id: "festung",
  positions: [
    ...block(0, 0, 0, 7, 9),
    ...block(1, 1, 1, 6, 8),
    ...block(2, 2, 2, 5, 7).filter((p) => !gate(p)),
  ],
};
