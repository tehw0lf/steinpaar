<script lang="ts">
  import { HELPS } from "../engine/types.ts";
  import { getLayout } from "../engine/layouts/index.ts";
  import { formatTime } from "../format.ts";
  import type { Texts } from "../i18n.ts";
  import { LEVEL_IDS, LEVELS, parTimeMs, type LevelId } from "../progression/levels.ts";

  let {
    t,
    layoutId,
    last,
    onpick,
    oncancel,
  }: {
    t: Texts;
    layoutId: string;
    last: LevelId;
    onpick: (level: LevelId) => void;
    oncancel: (() => void) | null;
  } = $props();

  const tiles = $derived(getLayout(layoutId).positions.length);
  const info = (id: LevelId) =>
    t.levelInfo(
      HELPS.reduce((sum, help) => sum + LEVELS[id].budget[help], 0),
      formatTime(parTimeMs(LEVELS[id], tiles)),
    );
</script>

<section class="picker">
  <h2>{t.chooseLevel}</h2>
  {#each LEVEL_IDS as id (id)}
    <button class="level" class:last={id === last} onclick={() => onpick(id)}>
      <strong>{t.levels[id]}</strong>
      <span>{info(id)}</span>
    </button>
  {/each}
  {#if oncancel}
    <button class="secondary" onclick={oncancel}>{t.cancel}</button>
  {/if}
</section>

<style>
  .picker {
    margin: auto;
    display: grid;
    gap: 12px;
    width: min(320px, 90%);
    text-align: center;
  }

  .level {
    display: grid;
    gap: 2px;
    padding: 14px;
    background: var(--surface);
    color: var(--on-surface);
    border: 3px solid transparent;
  }

  .last {
    border-color: var(--accent);
  }

  span {
    font-size: 0.85rem;
  }
</style>
