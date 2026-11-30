import type { Layout } from "../types.ts";
import { block } from "./block.ts";

/** Ein Kreuz aus zwei Balken, zur Mitte hin höher, 72 Steine. */
export const kreuz: Layout = {
  id: "kreuz",
  positions: [
    ...block(0, 4, 0, 3, 8),
    ...block(0, 0, 4, 2, 4),
    ...block(0, 10, 4, 2, 4),
    ...block(1, 5, 1, 2, 7),
    ...block(1, 1, 5, 2, 3),
    ...block(1, 9, 5, 2, 3),
    ...block(2, 6, 4, 1, 4),
    ...block(2, 4, 7, 1, 1),
    ...block(2, 8, 7, 1, 1),
  ],
};
