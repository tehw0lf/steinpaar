<script lang="ts">
  import type { Texts } from "../i18n.ts";
  import type { Kind, Look } from "../progression/cosmetics.ts";
  import type { DailyStatus } from "../progression/daily.ts";
  import { DAILY_CHAPTER, TIME_ATTACK_CHAPTER } from "../progression/modes.ts";
  import {
    CAMPAIGN,
    CHAPTERS,
    LEVELS_PER_CHAPTER,
    type CampaignLevel,
  } from "../progression/catalog.ts";
  import {
    BONUS_HELPS,
    chapterStars,
    isChapterOpen,
    isLevelOpen,
    playerLevel,
    totalStars,
    type Profile,
  } from "../progression/profile.ts";
  import Appearance from "./Appearance.svelte";

  let {
    profile,
    t,
    onlevel,
    onfree,
    onzen,
    ontimeattack,
    daily,
    ondaily,
    onresume,
    onbackup,
    due,
    look,
    winter,
    onlook,
  }: {
    profile: Profile;
    t: Texts;
    onlevel: (level: CampaignLevel) => void;
    onfree: () => void;
    onzen: () => void;
    ontimeattack: () => void;
    daily: { status: DailyStatus; streak: number; best: number };
    ondaily: () => void;
    onresume: (() => void) | null;
    onbackup: () => void;
    /** ungesicherter Fortschritt, an den erinnert werden soll */
    due: boolean;
    look: Look;
    winter: boolean;
    onlook: (kind: Kind, id: string) => void;
  } = $props();

  const rank = $derived(playerLevel(profile.xp));
  const stars = $derived(totalStars(profile));
  /** erstes offenes, noch nicht gewonnenes Level */
  const frontier = $derived(
    CAMPAIGN.find((l) => !(l.id in profile.levels) && isLevelOpen(profile, l))?.id,
  );

  /** Beim Öffnen der Karte dorthin blättern, wo es weitergeht, falls nicht sichtbar. */
  const reveal = (id: string) => (element: HTMLElement) => {
    if (id === frontier) element.scrollIntoView({ block: "nearest" });
  };
</script>

<div class="map">
  <section class="profile">
    {#if due}
      <p class="reminder" role="status">
        <span>{t.backupReminder}</span>
        <button class="primary" onclick={onbackup}>{t.backupNow}</button>
      </p>
    {/if}
    <div class="rank">
      <strong>{t.playerLevel(rank.level)}</strong>
      <span>{t.experience(rank.into, rank.needed)}</span>
      <progress max={rank.needed} value={rank.into} aria-label={t.playerLevel(rank.level)}></progress>
    </div>
    <dl aria-label={t.inventory}>
      {#each BONUS_HELPS as help (help)}
        <div data-inventory={help}>
          <dt>{t.helps[help]}</dt>
          <dd>{profile.inventory[help]}</dd>
        </div>
      {/each}
    </dl>
    <div class="actions">
      {#if onresume}<button class="primary" onclick={onresume}>{t.resume}</button>{/if}
      <button class="secondary" onclick={onfree}>{t.freePlay}</button>
      <button class="secondary" onclick={onzen}>{t.zen}</button>
      <button
        class="secondary timed"
        disabled={!isChapterOpen(profile, TIME_ATTACK_CHAPTER)}
        onclick={ontimeattack}
      >
        {t.timeAttack}
        {#if !isChapterOpen(profile, TIME_ATTACK_CHAPTER)}
          <small>{t.layoutLocked(TIME_ATTACK_CHAPTER)}</small>
        {/if}
      </button>
      <button class="secondary" onclick={onbackup}>{t.backup}</button>
    </div>
    <button
      class="daily"
      disabled={!isChapterOpen(profile, DAILY_CHAPTER)}
      data-daily={daily.status}
      onclick={ondaily}
    >
      <strong>{t.daily}</strong>
      {#if isChapterOpen(profile, DAILY_CHAPTER)}
        <span>{t.dailyStatus[daily.status]}</span>
        <small>{t.dailyStreak(daily.streak, daily.best)}</small>
      {:else}
        <span>{t.layoutLocked(DAILY_CHAPTER)}</span>
      {/if}
    </button>
    <Appearance {profile} {look} {winter} {t} onpick={onlook} />
  </section>

  {#each CHAPTERS as chapter (chapter.number)}
    {@const open = isChapterOpen(profile, chapter.number)}
    <section aria-labelledby="chapter-{chapter.number}">
      <h2 id="chapter-{chapter.number}">
        {t.chapterTitle(chapter.number, t.layouts[chapter.layoutId])}
      </h2>
      <p class="progress">
        {open
          ? t.starCount(chapterStars(profile, chapter.number), 3 * LEVELS_PER_CHAPTER)
          : t.locked(chapter.requiredStars - stars)}
      </p>
      <ol>
        {#each CAMPAIGN.filter((l) => l.chapter === chapter.number) as level (level.id)}
          {@const playable = isLevelOpen(profile, level)}
          {@const earned = profile.levels[level.id]?.stars ?? 0}
          <li>
            <button
              class:next={level.id === frontier}
              disabled={!playable}
              aria-label={t.levelLabel(level.id, earned, playable)}
              data-level={level.id}
              onclick={() => onlevel(level)}
              {@attach reveal(level.id)}
            >
              <strong>{level.number}</strong>
              <span aria-hidden="true">
                {#each [1, 2, 3] as star (star)}<i class:on={star <= earned}>★</i>{/each}
              </span>
            </button>
          </li>
        {/each}
      </ol>
    </section>
  {/each}

  <footer>
    <a href="/licenses.txt" target="_blank" rel="noopener">{t.licenses}</a>
    <!-- auch in der englischen Oberfläche deutsch beschriftet, darum ohne `i18n.ts` -->
    <a
      href="https://legal.tehwolf.de/impressum"
      target="_blank"
      rel="noopener noreferrer"
      lang="de">Impressum</a
    >
    <a
      href="https://legal.tehwolf.de/datenschutz"
      target="_blank"
      rel="noopener noreferrer"
      lang="de">Datenschutz</a
    >
  </footer>
</div>

<style>
  .map {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 12px 20px;
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    column-gap: 18px;
  }

  footer a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--muted);
    font-size: 0.85rem;
  }

  section {
    max-width: 460px;
    margin: 0 auto 20px;
  }

  .profile {
    display: grid;
    gap: 10px;
  }

  .rank {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px;
  }

  progress {
    grid-column: 1 / -1;
    width: 100%;
    accent-color: var(--accent);
  }

  dl {
    display: flex;
    gap: 18px;
  }

  dl div {
    display: flex;
    gap: 6px;
  }

  dt {
    color: var(--muted);
  }

  dd {
    font-weight: 800;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .timed:disabled {
    opacity: 0.55;
    cursor: default;
  }

  .timed small {
    display: block;
    font-size: 0.7rem;
  }

  .daily {
    display: grid;
    gap: 2px;
    padding: 8px 12px;
    background: var(--surface);
    color: var(--on-surface);
    text-align: left;
  }

  .daily:disabled {
    opacity: 0.55;
    cursor: default;
  }

  .daily small {
    font-size: 0.8rem;
  }

  .reminder {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    border: 2px solid var(--accent);
    border-radius: 12px;
  }

  .reminder button {
    white-space: nowrap;
  }

  h2 {
    font-size: 1.05rem;
  }

  .progress {
    margin: 2px 0 8px;
    color: var(--muted);
    font-size: 0.85rem;
  }

  ol {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    list-style: none;
  }

  li button {
    display: grid;
    justify-items: center;
    width: 100%;
    padding: 6px 0;
    background: var(--surface);
    color: var(--on-surface);
    border: 3px solid transparent;
  }

  li button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  li button.next {
    border-color: var(--accent);
  }

  i {
    font-style: normal;
    font-size: 0.8rem;
    opacity: 0.25;
  }

  i.on {
    color: #b26a00;
    opacity: 1;
  }

  :global(html[data-theme="dark"]) i.on {
    color: var(--accent);
  }
</style>
