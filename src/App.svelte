<script lang="ts">
  import { onDestroy } from "svelte";
  import { LocalAdapter } from "./lib/adapter/local.ts";
  import type { EngineErrorCode, GameState } from "./lib/engine/types.ts";
  import { TRANSLATIONS } from "./lib/i18n.ts";
  import { loadSettings, saveSettings } from "./lib/settings.ts";
  import Board from "./lib/components/Board.svelte";

  const adapter = new LocalAdapter();
  let settings = $state(loadSettings());
  let game = $state.raw<GameState | null>(null);
  let error = $state<EngineErrorCode | null>(null);

  const t = $derived(TRANSLATIONS[settings.lang]);
  const left = $derived(game ? game.removed.filter((r) => !r).length : 0);

  const start = () => {
    error = null;
    const [seed] = crypto.getRandomValues(new Int32Array(1));
    adapter.newGame({ layoutId: "pagode", seed, difficulty: 0.3 });
  };

  adapter.onError = (code) => (error = code);
  onDestroy(adapter.subscribe((next) => (game = next)));
  if (!adapter.hasGame) start();

  $effect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.lang = settings.lang;
    saveSettings(settings);
  });
</script>

<header>
  <h1>Steinpaar</h1>
  <p aria-live="polite" data-testid="tiles-left">{t.tilesLeft(left)}</p>
  <button
    class="icon"
    aria-label={settings.theme === "light" ? t.darkTheme : t.lightTheme}
    onclick={() => (settings.theme = settings.theme === "light" ? "dark" : "light")}
  >
    {settings.theme === "light" ? "☾" : "☀"}
  </button>
  <button
    class="icon"
    aria-label={t.switchLanguage}
    onclick={() => (settings.lang = settings.lang === "de" ? "en" : "de")}
  >
    {settings.lang === "de" ? "EN" : "DE"}
  </button>
  <button class="primary" onclick={start}>{t.newGame}</button>
</header>

<main>
  {#if error}
    <p class="error" role="alert">{t.errors[error]}</p>
  {/if}
  {#if game?.status === "won"}
    <section class="won">
      <h2>{t.wonTitle}</h2>
      <p>{t.wonText(game.mismatches + game.blockedTaps)}</p>
      <button class="primary" onclick={start}>{t.newGame}</button>
    </section>
  {:else if game}
    <Board {game} {t} ontap={(tile) => adapter.tap(tile)} />
  {/if}
</main>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: calc(8px + env(safe-area-inset-top)) 10px 8px;
  }

  h1 {
    font-size: 1.15rem;
  }

  header p {
    flex: 1;
    color: var(--muted);
    font-size: 0.85rem;
  }

  main {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding-bottom: env(safe-area-inset-bottom);
  }

  button {
    min-height: 44px;
    min-width: 44px;
    border-radius: 12px;
    background: var(--surface);
  }

  .primary {
    padding: 0 14px;
    background: var(--accent);
    color: var(--accent-text);
    font-weight: 700;
  }

  .error {
    text-align: center;
    padding: 6px;
  }

  .won {
    margin: auto;
    display: grid;
    gap: 14px;
    justify-items: center;
    text-align: center;
    padding: 24px;
  }
</style>
