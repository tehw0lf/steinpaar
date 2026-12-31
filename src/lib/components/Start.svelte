<script lang="ts">
  /** Der Start: vier Buttons, ohne Scrollen. */
  import type { Texts } from "../i18n.ts";

  let {
    t,
    standing,
    next,
    due,
    onplay,
    onlevels,
    onmodes,
    onsettings,
  }: {
    t: Texts;
    standing: string;
    /** was „Spielen“ startet */
    next: string;
    /** ungesicherter Fortschritt, an den erinnert werden soll */
    due: boolean;
    onplay: () => void;
    onlevels: () => void;
    onmodes: () => void;
    onsettings: () => void;
  } = $props();
</script>

<nav class="start" aria-label={t.menu}>
  <p>{standing}</p>
  <button class="primary play" onclick={onplay}>
    <strong>{t.play}</strong>
    <small>{next}</small>
  </button>
  <button class="secondary" onclick={onlevels}>{t.levelsTitle}</button>
  <button class="secondary" onclick={onmodes}>{t.modes}</button>
  <button class="secondary" onclick={onsettings}>
    {t.settings}
    {#if due}<small>{t.backupHint}</small>{/if}
  </button>
</nav>

<style>
  .start {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: grid;
    align-content: center;
    gap: 14px;
    width: min(320px, 90%);
    margin: 0 auto;
    padding-bottom: 12px;
    text-align: center;
  }

  button {
    display: grid;
    align-content: center;
    min-height: 60px;
    font-size: 1.1rem;
  }

  .play {
    min-height: 84px;
    font-size: 1.4rem;
  }

  small {
    font-size: 0.85rem;
    font-weight: 400;
  }

  p {
    color: var(--muted);
  }
</style>
