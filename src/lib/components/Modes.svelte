<script lang="ts">
  import type { Texts } from "../i18n.ts";
  import type { DailyStatus } from "../progression/daily.ts";
  import { DAILY_CHAPTER, TIME_ATTACK_CHAPTER } from "../progression/modes.ts";
  import { isChapterOpen, type Profile } from "../progression/profile.ts";

  let {
    profile,
    t,
    daily,
    ondaily,
    onfree,
    onzen,
    ontimeattack,
  }: {
    profile: Profile;
    t: Texts;
    daily: { status: DailyStatus; streak: number; best: number };
    ondaily: () => void;
    onfree: () => void;
    onzen: () => void;
    ontimeattack: () => void;
  } = $props();

  const dailyOpen = $derived(isChapterOpen(profile, DAILY_CHAPTER));
  const timedOpen = $derived(isChapterOpen(profile, TIME_ATTACK_CHAPTER));
</script>

<div class="modes">
  <h2>{t.modes}</h2>
  <button class="secondary daily" disabled={!dailyOpen} data-daily={daily.status} onclick={ondaily}>
    <strong>{t.daily}</strong>
    {#if dailyOpen}
      <span>{t.dailyStatus[daily.status]}</span>
      <small>{t.dailyStreak(daily.streak, daily.best)}</small>
    {:else}
      <span>{t.layoutLocked(DAILY_CHAPTER)}</span>
    {/if}
  </button>
  <button class="secondary" onclick={onfree}>{t.freePlay}</button>
  <button class="secondary" onclick={onzen}>{t.zen}</button>
  <button class="secondary" disabled={!timedOpen} onclick={ontimeattack}>
    {t.timeAttack}
    {#if !timedOpen}<small>{t.layoutLocked(TIME_ATTACK_CHAPTER)}</small>{/if}
  </button>
</div>

<style>
  .modes {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: grid;
    align-content: start;
    gap: 12px;
    width: min(320px, 90%);
    margin: 0 auto;
    padding-bottom: 12px;
    text-align: center;
  }

  h2 {
    font-size: 1.05rem;
  }

  button {
    display: grid;
    align-content: center;
    gap: 2px;
    min-height: 56px;
    padding: 8px 12px;
  }

  button:disabled {
    opacity: 0.55;
    cursor: default;
  }

  small {
    font-size: 0.8rem;
  }
</style>
