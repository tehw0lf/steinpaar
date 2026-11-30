import type { Layout } from "../types.ts";
import { block } from "./block.ts";

/** Fünf kleine Stapel, oben und unten durch einen Stein verbunden, 72 Steine. */
const island = (x: number, y: number) => [
  ...block(0, x, y, 3, 3),
  ...block(1, x + 1, y + 1, 2, 2),
  ...block(2, x + 2, y + 2, 1, 1),
];

export const inseln: Layout = {
  id: "inseln",
  positions: [
    ...island(0, 0),
    ...island(8, 0),
    ...island(4, 6),
    ...island(0, 12),
    ...island(8, 12),
    ...block(0, 6, 0, 1, 1),
    ...block(0, 6, 16, 1, 1),
  ],
};
