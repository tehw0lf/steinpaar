<script lang="ts">
  /** Eigene Steinmotive als SVG, ohne Schriftzeichen außer Ziffern. */
  import type { Dragon, Face, Wind } from "../engine/types.ts";

  let { face }: { face: Face } = $props();

  const kind = $derived(face.split("-")[0]);
  const value = $derived(face.split("-")[1]);
  const rank = $derived(Number(value));

  const grid = (xs: number[], ys: number[]) => ys.flatMap((y) => xs.map((x) => [x, y]));
  const four = grid([9, 21], [11, 29]);
  const SPOTS: Record<number, number[][]> = {
    1: [[15, 20]],
    2: [[15, 11], [15, 29]],
    3: [[8, 9], [15, 20], [22, 31]],
    4: four,
    5: [...four, [15, 20]],
    6: grid([9, 21], [9, 20, 31]),
    7: [[7, 6], [15, 9], [23, 12], ...grid([9, 21], [23, 33])],
    8: [...grid([7, 15, 23], [8]), ...grid([11, 19], [20]), ...grid([7, 15, 23], [32])],
    9: grid([7, 15, 23], [8, 20, 32]),
  };

  const WIND_ANGLE: Record<Wind, number> = { north: 0, east: 90, south: 180, west: 270 };
  const stickHeight = $derived(rank >= 6 ? 9 : 11);
  const radius = $derived(rank === 1 ? 10 : rank <= 6 ? 4.8 : 3.7);
  const accent = (i: number) => (rank % 2 === 1 && i === Math.floor(rank / 2) ? "#c62828" : null);
</script>

<svg viewBox="0 0 30 40" aria-hidden="true" focusable="false">
  {#if kind === "dots"}
    {#each SPOTS[rank] as [x, y], i (i)}
      <circle cx={x} cy={y} r={radius} fill={accent(i) ?? "#1565c0"} />
      <circle cx={x} cy={y} r={radius * 0.4} fill="var(--face, #fdf8e8)" />
    {/each}
  {:else if kind === "bamboo"}
    {#if rank === 1}
      <rect x="12.5" y="6" width="5" height="28" rx="2.5" fill="#2e7d32" />
      <path d="M14 18 C4 18 3 8 3 8 C12 8 14 13 14 18Z" fill="#2e7d32" />
      <path d="M16 28 C26 28 27 18 27 18 C18 18 16 23 16 28Z" fill="#2e7d32" />
    {:else}
      {#each SPOTS[rank] as [x, y], i (i)}
        <rect x={x - 2} y={y - stickHeight / 2} width="4" height={stickHeight} rx="2" fill={accent(i) ?? "#2e7d32"} />
        <rect x={x - 2.6} y={y - 0.6} width="5.2" height="1.2" fill="var(--face, #fdf8e8)" />
      {/each}
    {/if}
  {:else if kind === "characters"}
    <text x="15" y="23" text-anchor="middle" font-size="24" font-weight="800" fill="#211c33">{value}</text>
    <path d="M4 32 L15 27.5 L26 32 L15 36.5Z" fill="#c62828" />
  {:else if kind === "wind"}
    <circle cx="15" cy="20" r="13" fill="none" stroke="#283593" stroke-width="1.5" />
    <path
      d="M15 8 L23 20 L18 20 L18 31 L12 31 L12 20 L7 20Z"
      fill="#283593"
      transform="rotate({WIND_ANGLE[value as Wind]} 15 20)"
    />
  {:else if kind === "dragon"}
    {#if (value as Dragon) === "red"}
      <path d="M15 4 L27 20 L15 36 L3 20Z" fill="#c62828" />
      <path d="M15 13 L20 20 L15 27 L10 20Z" fill="var(--face, #fdf8e8)" />
    {:else if (value as Dragon) === "green"}
      <path d="M15 4 C30 14 28 30 15 36 C2 30 0 14 15 4Z" fill="#2e7d32" />
      <path d="M15 10 L15 33 M15 18 L9 14 M15 24 L21 20" fill="none" stroke="var(--face, #fdf8e8)" stroke-width="1.6" />
    {:else}
      <rect x="4" y="5" width="22" height="30" rx="3" fill="none" stroke="#1565c0" stroke-width="3" />
      <rect x="9" y="10" width="12" height="20" rx="1" fill="none" stroke="#1565c0" stroke-width="1.5" />
    {/if}
  {:else}
    {#if kind === "flower"}
      {#each [0, 72, 144, 216, 288] as angle (angle)}
        <ellipse cx="15" cy="7.5" rx="4.4" ry="6.5" fill="#d81b60" transform="rotate({angle} 15 14)" />
      {/each}
      <circle cx="15" cy="14" r="3.5" fill="#ffb300" />
    {:else}
      {#each [0, 45, 90, 135, 180, 225, 270, 315] as angle (angle)}
        <path d="M13.5 6 L15 1 L16.5 6Z" fill="#b84a00" transform="rotate({angle} 15 14)" />
      {/each}
      <circle cx="15" cy="14" r="7" fill="#b84a00" />
    {/if}
    <text x="15" y="37" text-anchor="middle" font-size="14" font-weight="800" fill="#211c33">{value}</text>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 86%;
    height: 90%;
    margin: auto;
  }
</style>
