import type { Layout } from "../types.ts";
import { block } from "./block.ts";

/** Stufen, die nach links oben ansteigen, 120 Steine. */
export const terrassen: Layout = {
  id: "terrassen",
  positions: [
    ...block(0, 0, 0, 7, 9),
    ...block(1, 0, 0, 5, 7),
    ...block(2, 0, 0, 4, 5),
    ...block(3, 3, 3, 1, 2),
  ],
};
