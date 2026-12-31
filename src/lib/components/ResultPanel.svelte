<script lang="ts">
  import type { GameState } from "../engine/types.ts";
  import { formatRemaining, formatTime } from "../format.ts";
  import type { Texts } from "../i18n.ts";
  import { COSMETICS, cosmeticKey } from "../progression/cosmetics.ts";
  import type { Level } from "../progression/levels.ts";
  import type { Reward } from "../progression/profile.ts";
  import { helpsUsed, score, slips, stars } from "../progression/scoring.ts";

  let {
    game,
    rules,
    reward,
    t,
    note,
    zen,
    daily,
    timed,
    onnext,
    onretry,
    onnew,
    onmenu,
  }: {
    game: GameState;
    rules: Level;
    reward: Reward | null;
    t: Texts;
    /** z. B. warum es noch nicht weitergeht */
    note: string | null;
    /** ohne Sterne, Zeit und Punkte */
    zen: boolean;
    /** beim Tagesbrett: ob der Versuch zählte, und die Serie danach */
    daily: { ranked: boolean; streak: number } | null;
    /** beim Zeitangriff: Restzeit und Bestzeit des Bretts */
    timed: { left: number; best: number | undefined } | null;
    onnext: (() => void) | null;
    onretry: () => void;
    /** `null`: Es gibt keine neue Verteilung (Tagesbrett) */
    onnew: (() => void) | null;
    onmenu: () => void;
  } = $props();

  const won = $derived(game.status === "won");
  const earned = $derived(stars(game, rules));
  const left = $derived(game.removed.filter((r) => !r).length);
  const unlocked = $derived(
    [...COSMETICS.table, ...COSMETICS.tileBack]
      .filter((item) => reward?.unlocked?.includes(cosmeticKey(item)))
      .map((item) => t.looks[item.id]),
  );
</script>

<section class="result" class:won aria-labelledby="result-title">
  <h2 id="result-title">{won ? t.wonTitle : t.lostTitle}</h2>
  {#if zen}
    {#if !won}<p>{t.tilesLeft(left)}</p>{/if}
  {:else if timed}
    {#if won}
      <p class="remaining"><strong>{t.timeRemaining(formatRemaining(timed.left))}</strong></p>
    {:else}
      {#if timed.left <= 0}<p>{t.timeIsUp}</p>{/if}
      <p>{t.tilesLeft(left)}</p>
    {/if}
    <div role="status">
      {#if won && game.retry}
        <p>{t.retryNoBest}</p>
      {:else if won && timed.left === timed.best}
        <p>{t.newBest}</p>
      {:else if timed.best !== undefined}
        <p>{t.bestTime(formatRemaining(timed.best))}</p>
      {/if}
    </div>
  {:else if won}
    <p class="stars" role="img" aria-label={t.stars(earned)} data-stars={earned}>
      {#each [1, 2, 3] as star (star)}
        <span class:off={star > earned}>★</span>
      {/each}
    </p>
    {#if game.retry}<p>{t.retryNote}</p>{/if}
    {#if reward}
      <div class="reward" role="status">
        <p><strong>{t.xpGained(reward.xp)}</strong></p>
        {#if reward.levelUp}<p>{t.levelUp(reward.levelUp)}</p>{/if}
        {#if reward.bonuses.length}
          <p>{t.bonusGained(reward.bonuses.map((help) => t.helps[help]).join(", "))}</p>
        {/if}
        {#if unlocked.length}<p>{t.unlocked(unlocked.join(", "))}</p>{/if}
      </div>
    {/if}
  {:else}
    <p>{t.tilesLeft(left)}</p>
  {/if}
  {#if daily}
    <p role="status">
      {#if !daily.ranked}
        {t.dailyPractice}
      {:else if won}
        {t.dailySolved(daily.streak)}
      {:else}
        {t.dailyFailed}
      {/if}
    </p>
  {/if}
  {#if !zen}
    <dl>
      <dt>{t.time}</dt>
      <dd>{formatTime(game.elapsed)}</dd>
      {#if !timed}
        <dt>{t.points}</dt>
        <dd>{score(game, rules)}</dd>
      {/if}
      <dt>{t.helpsUsed}</dt>
      <dd>{helpsUsed(game)}</dd>
      <dt>{t.slips}</dt>
      <dd>{slips(game)}</dd>
    </dl>
  {/if}
  {#if note}<p>{note}</p>{/if}
  <div class="actions">
    {#if onnext}<button class="primary" onclick={onnext}>{t.nextLevel}</button>{/if}
    {#if !won}<button class="primary" onclick={onretry}>{t.retry}</button>{/if}
    {#if onnew}<button class="secondary" onclick={onnew}>{t.newDeal}</button>{/if}
    <button class="secondary" onclick={onmenu}>{t.menu}</button>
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
    color: var(--star, var(--accent));
  }

  .remaining {
    font-size: 1.6rem;
  }

  .off {
    opacity: 0.25;
  }

  dl {
    display: grid;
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
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
</style>
