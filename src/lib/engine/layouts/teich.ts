import type { Layout, Pos } from "../types.ts";
import { block } from "./block.ts";

/** Ein Ufer um eine offene Wasserfläche, mit vier erhöhten Ecken, 76 Steine. */
const water = (p: Pos) => p.x >= 3 && p.x <= 9 && p.y >= 3 && p.y <= 13;

export const teich: Layout = {
  id: "teich",
  positions: [
    ...block(0, 0, 0, 7, 9).filter((p) => !water(p)),
    ...block(1, 1, 1, 6, 8).filter((p) => !water(p)),
    ...[2, 10].flatMap((x) => [2, 14].map((y) => ({ x, y, z: 2 }))),
  ],
};
