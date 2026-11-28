import type { Layout } from "../types.ts";
import { block } from "./block.ts";

/** Zwei flache Beete mit einem Weg dazwischen, 72 Steine. */
export const garten: Layout = {
  id: "garten",
  positions: [
    ...block(0, 0, 0, 7, 3),
    ...block(0, 5, 6, 2, 1),
    ...block(0, 0, 8, 7, 3),
    ...block(1, 2, 1, 5, 2),
    ...block(1, 5, 6, 2, 1),
    ...block(1, 2, 9, 5, 2),
    ...block(2, 4, 2, 3, 1),
    ...block(2, 4, 10, 3, 1),
  ],
};
