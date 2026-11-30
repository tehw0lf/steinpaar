<script lang="ts">
  /** Brett und Stufe für freies Spiel oder Zen, nur das Brett für den Zeitangriff. */
  import { getLayout, LAYOUTS } from "../engine/layouts/index.ts";
  import { HELPS } from "../engine/types.ts";
  import { formatRemaining, formatTime } from "../format.ts";
  import type { Texts } from "../i18n.ts";
  import { CHAPTERS } from "../progression/catalog.ts";
  import { LEVEL_IDS, LEVELS, parTimeMs, type LevelId } from "../progression/levels.ts";
  import { isLayoutOpen } from "../progression/modes.ts";
  import type { Profile } from "../progression/profile.ts";
  import { TIME_ATTACK_CLOCK } from "../progression/timeAttack.ts";

  let {
    t,
    profile,
    kind,
    layoutId,
    last,
    onlayout,
    onpick,
    onstart,
    oncancel,
  }: {
    t: Texts;
    profile: Profile;
    kind: "free" | "zen" | "timeAttack";
    layoutId: string;
    last: LevelId;
    onlayout: (id: string) => void;
    onpick: (level: LevelId) => void;
    /** Zeitangriff: Er hat keine Stufen */
    onstart: () => void;
    oncancel: () => void;
  } = $props();

  const zen = $derived(kind === "zen");
  const timed = $derived(kind === "timeAttack");
  const tiles = $derived(getLayout(layoutId).positions.length);
  const note = (id: string, count: number) => {
    const best = profile.timeAttack[id];
    return timed && best !== undefined ? t.bestTime(formatRemaining(best)) : count;
  };
  const info = (id: LevelId) => {
    const helps = HELPS.reduce(
      (sum, help) => sum + (zen && help === "undo" ? 0 : LEVELS[id].budget[help]),
      0,
    );
    return zen ? t.zenInfo(helps) : t.levelInfo(helps, formatTime(parTimeMs(LEVELS[id], tiles)));
  };
  const chapterOf = (id: string) => CHAPTERS.find((c) => c.layoutId === id)?.number;
</script>

<div class="scroll">
  <section class="picker">
    {#if zen}<p>{t.zenIntro}</p>{/if}
    {#if timed}
      <p>
        {t.timeAttackIntro(
          formatTime(TIME_ATTACK_CLOCK.startMs),
          TIME_ATTACK_CLOCK.perPairMs / 1000,
          TIME_ATTACK_CLOCK.slipMs / 1000,
        )}
      </p>
    {/if}
    <h2 id="layouts-title">{t.chooseLayout}</h2>
    <ul aria-labelledby="layouts-title">
      {#each LAYOUTS as layout (layout.id)}
        {@const open = isLayoutOpen(profile, layout.id)}
        {@const chapter = chapterOf(layout.id)}
        <li>
          <button
            class="choice"
            class:chosen={layout.id === layoutId}
            disabled={!open}
            aria-pressed={layout.id === layoutId}
            aria-label={t.layoutLabel(t.layouts[layout.id], layout.positions.length)}
            data-layout={layout.id}
            onclick={() => onlayout(layout.id)}
          >
            <strong>{t.layouts[layout.id]}</strong>
            <span>
              {open || !chapter
                ? note(layout.id, layout.positions.length)
                : t.layoutLocked(chapter)}
            </span>
          </button>
        </li>
      {/each}
    </ul>
    {#if timed}
      <button class="primary" onclick={onstart}>{t.start}</button>
    {:else}
      <h2>{t.chooseLevel}</h2>
      {#each LEVEL_IDS as id (id)}
        <button class="choice" class:chosen={id === last} onclick={() => onpick(id)}>
          <strong>{t.levels[id]}</strong>
          <span>{info(id)}</span>
        </button>
      {/each}
    {/if}
    <button class="secondary" onclick={oncancel}>{t.map}</button>
  </section>
</div>

<style>
  .scroll {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow-y: auto;
    padding-bottom: 12px;
  }

  .picker {
    margin: auto;
    display: grid;
    gap: 10px;
    width: min(320px, 90%);
    text-align: center;
  }

  h2 {
    font-size: 1.05rem;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    list-style: none;
  }

  li {
    display: flex;
  }

  .choice {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: 8px;
    background: var(--surface);
    color: var(--on-surface);
    border: 3px solid transparent;
  }

  .choice:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .chosen {
    border-color: var(--accent);
  }

  span {
    font-size: 0.85rem;
  }
</style>
