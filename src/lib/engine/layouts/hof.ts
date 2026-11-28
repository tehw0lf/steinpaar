import type { Layout, Pos } from "../types.ts";
import { block } from "./block.ts";

/** Versetzte Mauern um einen Innenhof mit Ecktürmen, 132 Steine. */
const outside = (left: number, right: number, top: number, bottom: number) => (p: Pos) =>
  p.x < left || p.x > right || p.y < top || p.y > bottom;

const corners = [3, 9].flatMap((x) => [3, 5, 11, 13].map((y) => ({ x, y, z: 3 })));

export const hof: Layout = {
  id: "hof",
  positions: [
    ...block(0, 0, 0, 7, 9).filter(outside(4, 8, 6, 10)),
    ...block(1, 1, 1, 6, 8).filter(outside(5, 7, 7, 9)),
    ...block(2, 2, 2, 5, 7).filter(outside(4, 8, 6, 10)),
    ...corners,
  ],
};
