<script lang="ts">
  import { onDestroy } from "svelte";
  import { LocalAdapter } from "./lib/adapter/local.ts";
  import type { EngineErrorCode, Face, GameState, Help } from "./lib/engine/types.ts";
  import { formatTime } from "./lib/format.ts";
  import { TRANSLATIONS } from "./lib/i18n.ts";
  import type { LevelId } from "./lib/progression/levels.ts";
  import { loadSettings, saveSettings } from "./lib/settings.ts";
  import Board from "./lib/components/Board.svelte";
  import LevelPicker from "./lib/components/LevelPicker.svelte";
  import ResultPanel from "./lib/components/ResultPanel.svelte";
  import Reveal from "./lib/components/Reveal.svelte";
  import Toolbar from "./lib/components/Toolbar.svelte";

  const LAYOUT = "pagode";
  const REVEAL_MS = 3000;

  const adapter = new LocalAdapter();
  let settings = $state(loadSettings());
  let game = $state.raw<GameState | null>(null);
  let level = $state<LevelId | null>(null);
  let error = $state<EngineErrorCode | null>(null);
  /** Stufenauswahl offen */
  let picking = $state(false);
  /** Lupe gewählt, wartet auf einen Stein */
  let peeking = $state(false);
  let revealed = $state.raw<Face[] | null>(null);
  let now = $state(0);
  let revealTimer: ReturnType<typeof setTimeout> | undefined;

  const t = $derived(TRANSLATIONS[settings.lang]);
  const left = $derived(game ? game.removed.filter((r) => !r).length : 0);
  const choosing = $derived(picking || !game);
  const over = $derived(game?.status === "won" || game?.status === "lost");

  function reveal(faces: Face[] | null) {
    clearTimeout(revealTimer);
    revealed = faces;
    if (faces) revealTimer = setTimeout(() => (revealed = null), REVEAL_MS);
  }

  adapter.onError = (code) => (error = code);
  onDestroy(
    adapter.subscribe((next) => {
      game = next;
      level = adapter.level;
      error = null;
      now = adapter.elapsed();
      const peek = next.events.find((event) => event.type === "peek");
      if (peek) peeking = false;
      reveal(peek ? peek.below.map((tile) => next.faces[tile]) : null);
    }),
  );

  /** Die Uhr steht, solange das Brett nicht zu sehen ist. */
  function syncClock() {
    if (document.hidden || picking) adapter.pause();
    else adapter.resume();
    now = adapter.elapsed();
  }
  syncClock();

  const ticker = setInterval(() => (now = adapter.elapsed()), 500);
  onDestroy(() => {
    clearInterval(ticker);
    clearTimeout(revealTimer);
  });

  function openPicker(open: boolean) {
    picking = open;
    peeking = false;
    error = null;
    reveal(null);
    syncClock();
  }

  function start(chosen: LevelId) {
    settings.level = chosen;
    openPicker(false);
    const [seed] = crypto.getRandomValues(new Int32Array(1));
    adapter.newGame({ layoutId: LAYOUT, seed, level: chosen });
  }

  function tap(tile: number) {
    if (game?.status !== "playing") return;
    adapter.dispatch({ type: peeking ? "peek" : "tap", tile });
  }

  function help(kind: Help) {
    error = null;
    if (kind === "peek") {
      peeking = !peeking;
    } else {
      peeking = false;
      adapter.dispatch({ type: kind });
    }
  }

  $effect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.lang = settings.lang;
    saveSettings(settings);
  });
</script>

<svelte:document onvisibilitychange={syncClock} />

<header>
  <div class="title">
    <h1>Steinpaar</h1>
    {#if game && level && !choosing}
      <p>
        {t.levels[level]} ·
        <span data-testid="timer">{formatTime(over ? game.elapsed : now)}</span> ·
        <span aria-live="polite" data-testid="tiles-left">{t.tilesLeft(left)}</span>
      </p>
    {/if}
  </div>
  {#if choosing}
    <button
      class="secondary"
      aria-label={settings.theme === "light" ? t.darkTheme : t.lightTheme}
      onclick={() => (settings.theme = settings.theme === "light" ? "dark" : "light")}
    >
      {settings.theme === "light" ? "☾" : "☀"}
    </button>
    <button
      class="secondary"
      aria-label={t.switchLanguage}
      onclick={() => (settings.lang = settings.lang === "de" ? "en" : "de")}
    >
      {settings.lang === "de" ? "EN" : "DE"}
    </button>
  {:else}
    <button class="primary" onclick={() => openPicker(true)}>{t.newGame}</button>
  {/if}
</header>

<!-- liegt über der Kopfzeile, damit beim Wählen kein Stein verdeckt wird -->
{#if !choosing && (error || peeking)}
  <p class="message" role={error ? "alert" : "status"}>
    {error ? t.errors[error] : t.peekPrompt}
  </p>
{/if}

<main>
  {#if choosing || !game || !level}
    <LevelPicker
      {t}
      layoutId={LAYOUT}
      last={settings.level}
      onpick={start}
      oncancel={game ? () => openPicker(false) : null}
    />
  {:else}
    {#if game.status !== "won"}
      <div class="stage">
        <Board {game} {t} ontap={tap} />
        {#if revealed}<Reveal faces={revealed} {t} />{/if}
      </div>
    {/if}

    {#if over}
      <ResultPanel
        {game}
        {level}
        {t}
        onretry={() => adapter.retry()}
        onnew={() => openPicker(true)}
      />
    {:else}
      {#if game.status === "stuck"}
        <section class="stuck" role="alert">
          <div>
            <h2>{t.stuckTitle}</h2>
            <p>{t.stuckText}</p>
          </div>
          <button class="secondary" onclick={() => adapter.dispatch({ type: "giveUp" })}>
            {t.giveUp}
          </button>
        </section>
      {/if}
      <Toolbar {game} {t} {peeking} onhelp={help} />
    {/if}
  {/if}
</main>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: calc(8px + env(safe-area-inset-top)) 10px 8px;
    min-height: calc(60px + env(safe-area-inset-top));
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  h1 {
    font-size: 1.15rem;
  }

  .title p {
    color: var(--muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }

  main {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding-bottom: env(safe-area-inset-bottom);
  }

  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .message {
    position: fixed;
    top: calc(4px + env(safe-area-inset-top));
    left: 8px;
    right: 8px;
    z-index: 10000;
    padding: 8px;
    border-radius: 10px;
    background: var(--surface);
    color: var(--on-surface);
    text-align: center;
    pointer-events: none;
  }

  .stuck {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0 10px;
    padding: 10px;
    border-radius: 12px;
    border: 2px solid var(--accent);
  }

  .stuck div {
    flex: 1;
  }

  .stuck h2 {
    font-size: 1rem;
  }

  .stuck p {
    font-size: 0.85rem;
  }
</style>
