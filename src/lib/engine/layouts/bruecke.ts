import type { Layout } from "../types.ts";
import { block } from "./block.ts";

/** Zwei Türme, verbunden durch eine Brücke, 108 Steine. */
const tower = (x: number) => [
  ...block(0, x, 0, 3, 9),
  ...block(1, x + 1, 2, 2, 7),
  ...block(2, x + 2, 4, 1, 5),
  ...block(3, x + 2, 6, 1, 3),
  ...block(4, x + 2, 8, 1, 1),
];

export const bruecke: Layout = {
  id: "bruecke",
  positions: [
    ...tower(0),
    ...tower(8),
    ...block(0, 6, 0, 1, 1),
    ...block(0, 6, 6, 1, 3),
    ...block(0, 6, 16, 1, 1),
    ...block(1, 5, 7, 2, 1),
    ...block(2, 6, 7, 1, 1),
  ],
};
