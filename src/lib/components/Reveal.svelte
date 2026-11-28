<script lang="ts">
  /** Was die Lupe unter einem Stein zeigt, von oben nach unten. */
  import type { Face } from "../engine/types.ts";
  import { faceName, type Texts } from "../i18n.ts";
  import TileFace from "./TileFace.svelte";

  let { faces, t }: { faces: Face[]; t: Texts } = $props();
</script>

<div class="reveal" role="status" data-testid="reveal">
  <p>{t.peekTitle}</p>
  <ul>
    {#each faces as face, i (i)}
      <li aria-label={faceName(t, face)}><TileFace {face} /></li>
    {/each}
  </ul>
</div>

<style>
  .reveal {
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 8px;
    z-index: 10000;
    display: grid;
    gap: 6px;
    justify-items: center;
    padding: 10px;
    border-radius: 12px;
    background: var(--surface);
    color: var(--on-surface);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    list-style: none;
  }

  li {
    display: flex;
    width: 42px;
    height: 56px;
    border: 1px solid var(--tile-border);
    border-radius: 6px;
    background: #fdf8e8;
  }
</style>
