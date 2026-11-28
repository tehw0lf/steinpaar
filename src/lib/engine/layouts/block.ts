import type { Pos } from "../types.ts";

/** Rechteck aus `cols`×`rows` Steinen, Ursprung in halben Steineinheiten. */
export function block(z: number, x: number, y: number, cols: number, rows: number): Pos[] {
  return Array.from({ length: cols * rows }, (_, i) => ({
    x: x + (i % cols) * 2,
    y: y + Math.floor(i / cols) * 2,
    z,
  }));
}
