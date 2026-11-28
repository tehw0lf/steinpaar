import type { Layout, Pos } from "../types.ts";
import { block } from "./block.ts";

/**
 * Eigenes Layout im Hochformat (7 Steine breit, 8 hoch), damit die Steine auf
 * dem Handy groß genug zum Antippen bleiben. 96 Steine auf vier Ebenen.
 */
const corner = (p: Pos) => (p.x === 0 || p.x === 12) && (p.y === 0 || p.y === 14);

export const pagode: Layout = {
  id: "pagode",
  positions: [
    ...block(0, 0, 0, 7, 8).filter((p) => !corner(p)),
    ...block(1, 2, 2, 5, 6),
    ...block(2, 4, 4, 3, 4),
    ...block(3, 6, 5, 1, 1),
    ...block(3, 6, 9, 1, 1),
  ],
};
