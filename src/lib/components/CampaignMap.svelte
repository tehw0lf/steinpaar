<script lang="ts">
  /** Die Level der Kampagne: nur offene, dazu das nächste Ziel. */
  import type { Texts } from "../i18n.ts";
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

  let {
    profile,
    t,
    onlevel,
  }: {
    profile: Profile;
    t: Texts;
    onlevel: (level: CampaignLevel) => void;
  } = $props();

  const rank = $derived(playerLevel(profile.xp));
  const stars = $derived(totalStars(profile));
  const chapters = $derived(CHAPTERS.filter((c) => isChapterOpen(profile, c.number)));
  const locked = $derived(CHAPTERS.find((c) => !isChapterOpen(profile, c.number)));
  /** erstes offenes, noch nicht gewonnenes Level */
  const frontier = $derived(
    CAMPAIGN.find((l) => !(l.id in profile.levels) && isLevelOpen(profile, l))?.id,
  );

  /** Beim Öffnen dorthin blättern, wo es weitergeht, falls nicht sichtbar. */
  const reveal = (id: string) => (element: HTMLElement) => {
    if (id === frontier) element.scrollIntoView({ block: "nearest" });
  };
</script>

<div class="levels">
  <section class="profile">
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
  </section>

  {#each chapters as chapter (chapter.number)}
    <section aria-labelledby="chapter-{chapter.number}">
      <h2 id="chapter-{chapter.number}">
        {t.chapterTitle(chapter.number, t.layouts[chapter.layoutId])}
      </h2>
      <p class="progress">
        {t.starCount(chapterStars(profile, chapter.number), 3 * LEVELS_PER_CHAPTER)}
      </p>
      <ol>
        {#each CAMPAIGN.filter((l) => l.chapter === chapter.number && isLevelOpen(profile, l)) as level (level.id)}
          {@const earned = profile.levels[level.id]?.stars ?? 0}
          <li>
            <button
              class:next={level.id === frontier}
              aria-label={t.levelLabel(level.id, earned)}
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

  {#if locked}
    <section class="upcoming">
      <h2>{t.chapterTitle(locked.number, t.layouts[locked.layoutId])}</h2>
      <p class="progress">{t.locked(locked.requiredStars - stars)}</p>
    </section>
  {/if}
</div>

<style>
  .levels {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 12px 20px;
  }

  section {
    max-width: 460px;
    margin: 0 auto 20px;
  }

  .profile {
    display: grid;
    gap: 10px;
  }

  .upcoming {
    opacity: 0.75;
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
