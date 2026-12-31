<script lang="ts">
  import { getLayout } from "../engine/layouts/index.ts";
  import { isCovered, isFree } from "../engine/rules.ts";
  import type { GameState } from "../engine/types.ts";
  import { faceName, type Texts } from "../i18n.ts";
  import { faceColor } from "./depth.ts";
  import TileFace from "./TileFace.svelte";

  let { game, t, ontap }: { game: GameState; t: Texts; ontap: (tile: number) => void } = $props();

  /** Seitenverhältnis eines Steins und Versatz je Ebene, relativ zur Breite */
  const RATIO = 4 / 3;
  const LIFT = 0.1;

  let width = $state(0);
  let height = $state(0);

  const layout = $derived(getLayout(game.layoutId));
  const cols = $derived(Math.max(...layout.positions.map((p) => p.x)) / 2 + 1);
  const rows = $derived(Math.max(...layout.positions.map((p) => p.y)) / 2 + 1);
  const top = $derived(Math.max(...layout.positions.map((p) => p.z)));
  const spanX = $derived(cols + (top + 1) * LIFT);
  const spanY = $derived(rows * RATIO + (top + 1) * LIFT);
  const tile = $derived(Math.floor(Math.min(width / spanX, height / spanY)));

  const slips = $derived(game.mismatches + game.blockedTaps);
  const shaken = $derived.by(() => {
    const event = game.events[0];
    if (event?.type === "blocked") return [event.tile];
    if (event?.type === "mismatch") return event.tiles;
    return [];
  });
</script>

<div class="area" bind:clientWidth={width} bind:clientHeight={height}>
  <div
    class="board"
    role="group"
    aria-label={t.board}
    style:width="{spanX * tile}px"
    style:height="{spanY * tile}px"
    style:--tile="{tile}px"
  >
    {#each layout.positions as p, i (i)}
      {#if !game.removed[i]}
        {@const covered = isCovered(layout, game.removed, i)}
        <!-- Bewusst kein Hinweis darauf, welche Steine frei sind; data-free dient den Tests -->
        <button
          class="tile"
          class:selected={game.selected === i}
          class:hinted={game.hinted?.includes(i)}
          class:shake-a={shaken.includes(i) && slips % 2 === 0}
          class:shake-b={shaken.includes(i) && slips % 2 === 1}
          style:left="{((p.x / 2) + (top - p.z) * LIFT) * tile}px"
          style:top="{((p.y / 2) * RATIO + (top - p.z) * LIFT) * tile}px"
          style:z-index={p.z * 1000 + p.y * 30 + p.x}
          style:--level-face={faceColor(top - p.z)}
          aria-label={covered ? t.hiddenTile : faceName(t, game.faces[i])}
          aria-pressed={game.selected === i}
          data-tile={i}
          data-face={game.faces[i]}
          data-z={p.z}
          data-free={isFree(layout, game.removed, i)}
          data-hinted={game.hinted?.includes(i) ? "true" : undefined}
          onclick={() => ontap(i)}
        >
          <TileFace face={game.faces[i]} />
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .area {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 4px;
  }

  .board {
    position: relative;
  }

  .tile {
    position: absolute;
    display: flex;
    width: var(--tile);
    height: calc(var(--tile) * 4 / 3);
    border: 1px solid var(--tile-border);
    border-radius: calc(var(--tile) * 0.14);
    --face: var(--level-face);
    background: var(--face);
    box-shadow:
      calc(var(--tile) * 0.05) calc(var(--tile) * 0.05) 0 var(--tile-edge),
      calc(var(--tile) * 0.1) calc(var(--tile) * 0.1) 0 var(--tile-edge-dark),
      calc(var(--tile) * 0.14) calc(var(--tile) * 0.14) 6px rgba(0, 0, 0, 0.45);
    touch-action: manipulation;
  }

  .hinted {
    --face: #c8f2ff;
    outline: 3px dashed #0277bd;
    outline-offset: -3px;
  }

  .selected {
    --face: #ffe082;
    border-color: #b26a00;
    outline: 3px solid #b26a00;
    outline-offset: -3px;
  }

  .shake-a {
    animation: shake-a 0.25s;
  }

  .shake-b {
    animation: shake-b 0.25s;
  }

  /* zwei gleiche Animationen, damit ein erneuter Fehlgriff sie neu startet */
  @keyframes shake-a {
    25% { translate: -4px 0; }
    75% { translate: 4px 0; }
  }

  @keyframes shake-b {
    25% { translate: -4px 0; }
    75% { translate: 4px 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .shake-a,
    .shake-b {
      animation: none;
    }
  }
</style>
