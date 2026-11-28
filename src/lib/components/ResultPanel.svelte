<script lang="ts">
  import type { GameState } from "../engine/types.ts";
  import { formatTime } from "../format.ts";
  import type { Texts } from "../i18n.ts";
  import { LEVELS, type LevelId } from "../progression/levels.ts";
  import { helpsUsed, score, slips, stars } from "../progression/scoring.ts";

  let {
    game,
    level,
    t,
    onretry,
    onnew,
  }: {
    game: GameState;
    level: LevelId;
    t: Texts;
    onretry: () => void;
    onnew: () => void;
  } = $props();

  const won = $derived(game.status === "won");
  const earned = $derived(stars(game, LEVELS[level]));
  const left = $derived(game.removed.filter((r) => !r).length);
</script>

<section class="result" class:won aria-labelledby="result-title">
  <h2 id="result-title">{won ? t.wonTitle : t.lostTitle}</h2>
  {#if won}
    <p class="stars" role="img" aria-label={t.stars(earned)} data-stars={earned}>
      {#each [1, 2, 3] as star (star)}
        <span class:off={star > earned}>★</span>
      {/each}
    </p>
    {#if game.retry}<p class="note">{t.retryNote}</p>{/if}
  {:else}
    <p>{t.tilesLeft(left)}</p>
  {/if}
  <dl>
    <dt>{t.time}</dt>
    <dd>{formatTime(game.elapsed)}</dd>
    <dt>{t.points}</dt>
    <dd>{score(game, LEVELS[level])}</dd>
    <dt>{t.helpsUsed}</dt>
    <dd>{helpsUsed(game)}</dd>
    <dt>{t.slips}</dt>
    <dd>{slips(game)}</dd>
  </dl>
  <div class="actions">
    {#if !won}<button class="secondary" onclick={onretry}>{t.retry}</button>{/if}
    <button class="primary" onclick={onnew}>{t.newGame}</button>
  </div>
</section>

<style>
  .result {
    display: grid;
    gap: 8px;
    justify-items: center;
    text-align: center;
    padding: 10px 16px 14px;
  }

  .won {
    margin: auto;
    gap: 16px;
  }

  .stars {
    font-size: 3rem;
    color: var(--accent);
  }

  .off {
    opacity: 0.25;
  }

  dl {
    display: grid;
    grid-template-columns: repeat(4, auto);
    grid-template-rows: auto auto;
    grid-auto-flow: column;
    column-gap: 18px;
  }

  dt {
    font-size: 0.75rem;
    color: var(--muted);
  }

  dd {
    font-weight: 800;
  }

  .actions {
    display: flex;
    gap: 10px;
  }
</style>
