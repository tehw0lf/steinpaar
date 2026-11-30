<script lang="ts">
  import { onDestroy } from "svelte";
  import { registerSW } from "virtual:pwa-register";
  import { LocalAdapter } from "./lib/adapter/local.ts";
  import type { Snapshot } from "./lib/adapter/types.ts";
  import { getLayout } from "./lib/engine/layouts/index.ts";
  import { tilesBelow } from "./lib/engine/rules.ts";
  import { timeLeft } from "./lib/engine/status.ts";
  import type { EngineErrorCode, Face, Help } from "./lib/engine/types.ts";
  import { formatRemaining, formatTime } from "./lib/format.ts";
  import { TRANSLATIONS } from "./lib/i18n.ts";
  import {
    CAMPAIGN,
    CHAPTERS,
    FREE_LAYOUT,
    rulesFor,
    type GameMode,
  } from "./lib/progression/catalog.ts";
  import { DEFAULT_LOOK, wearable } from "./lib/progression/cosmetics.ts";
  import { currentStreak, dailyStatus, localDate } from "./lib/progression/daily.ts";
  import type { LevelId } from "./lib/progression/levels.ts";
  import { isLayoutOpen, isModeOpen } from "./lib/progression/modes.ts";
  import { isChapterOpen, isLevelOpen, totalStars } from "./lib/progression/profile.ts";
  import { isFestive } from "./lib/season.ts";
  import { loadSettings, saveSettings } from "./lib/settings.ts";
  import { createFeedback } from "./lib/sounds.ts";
  import { SAVE_KEY } from "./lib/storage/store.ts";
  import { isBackupDue } from "./lib/storage/transfer.ts";
  import { watchUpdates } from "./lib/update.ts";
  import BackupPanel from "./lib/components/BackupPanel.svelte";
  import Board from "./lib/components/Board.svelte";
  import CampaignMap from "./lib/components/CampaignMap.svelte";
  import ConfirmDialog from "./lib/components/ConfirmDialog.svelte";
  import Garland from "./lib/components/Garland.svelte";
  import LevelPicker from "./lib/components/LevelPicker.svelte";
  import ResultPanel from "./lib/components/ResultPanel.svelte";
  import Reveal from "./lib/components/Reveal.svelte";
  import Snow from "./lib/components/Snow.svelte";
  import Toolbar from "./lib/components/Toolbar.svelte";

  type View = "map" | "free" | "zen" | "timeAttack" | "game" | "backup";
  interface Question {
    title: string;
    text: string;
    confirm: string;
    yes: () => void;
  }

  const REVEAL_MS = 3000;
  const CELEBRATION_MS = 3500;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const defaultThemeColor = themeColor?.getAttribute("content") ?? "";

  const adapter = new LocalAdapter();
  const feedback = createFeedback();
  let settings = $state(loadSettings());
  let snapshot = $state.raw<Snapshot>(null!);
  let view = $state<View>("map");
  let question = $state.raw<Question | null>(null);
  let error = $state<EngineErrorCode | null>(null);
  /** Lupe gewählt, wartet auf einen Stein */
  let peeking = $state(false);
  let revealed = $state.raw<Face[] | null>(null);
  let now = $state(0);
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  let persisted = false;
  let season = $state(isFestive(new Date()));
  let today = $state(localDate(new Date()));
  let celebrating = $state(false);
  let celebrationTimer: ReturnType<typeof setTimeout> | undefined;
  let updateReady = $state(false);
  const updates = watchUpdates(
    registerSW,
    () => (updateReady = true),
    () => location.reload(),
  );

  const t = $derived(TRANSLATIONS[settings.lang]);
  const festive = $derived(season && settings.festive);
  const look = $derived(wearable(snapshot.profile, settings));
  const backupDue = $derived(isBackupDue(snapshot.profile, snapshot.backup, Date.now()));
  const game = $derived(snapshot.game);
  const mode = $derived(snapshot.mode);
  const rules = $derived(mode ? rulesFor(mode)! : null);
  const running = $derived(game?.status === "playing" || game?.status === "stuck");
  const over = $derived(game?.status === "won" || game?.status === "lost");
  const left = $derived(game ? game.removed.filter((r) => !r).length : 0);
  const level = $derived(
    mode?.type === "campaign" ? CAMPAIGN.find((l) => l.id === mode.id)! : null,
  );
  const title = $derived.by(() => {
    if (level) return `${t.layouts[level.layoutId]} ${level.number}`;
    if (!mode || mode.type === "campaign") return "";
    if (mode.type === "daily") return `${t.daily} · ${t.layouts[rules!.layoutId]}`;
    if (mode.type === "timeAttack") return `${t.timeShort} · ${t.layouts[mode.layoutId]}`;
    const layout = t.layouts[mode.layoutId];
    return mode.type === "zen" ? `${t.zen} · ${layout}` : `${layout} · ${t.levels[mode.level]}`;
  });
  const zen = $derived(mode?.type === "zen");
  /** angezeigte Zeit: gespielt oder, mit Countdown, verbleibend */
  const clock = $derived.by(() => {
    if (!game) return { text: "", low: false };
    const played = over ? game.elapsed : now;
    const remaining = timeLeft(game, played);
    if (remaining === null) return { text: formatTime(played), low: false };
    return { text: formatRemaining(remaining), low: !over && remaining <= 10_000 };
  });
  /** Der gewertete Versuch von heute läuft noch. */
  const dailyRunning = $derived(
    running && snapshot.ranked && mode?.type === "daily" && mode.date === today,
  );
  const daily = $derived({
    status: dailyStatus(snapshot.profile.daily, today, dailyRunning),
    streak: currentStreak(snapshot.profile.daily, today, dailyRunning),
    best: snapshot.profile.daily.bestStreak,
  });
  /** gewähltes Brett, solange es (etwa nach einem Import) noch offen ist */
  const layout = $derived(
    isLayoutOpen(snapshot.profile, settings.layout) ? settings.layout : FREE_LAYOUT,
  );
  const following = $derived(level ? CAMPAIGN[CAMPAIGN.indexOf(level) + 1] : undefined);
  const nextOpen = $derived(
    game?.status === "won" && following && isLevelOpen(snapshot.profile, following),
  );
  /** Nach dem letzten Level eines Kapitels: was zum nächsten noch fehlt */
  const lockNote = $derived.by(() => {
    if (game?.status !== "won" || !following) return null;
    if (isChapterOpen(snapshot.profile, following.chapter)) return null;
    const needed = CHAPTERS[following.chapter - 1].requiredStars;
    return t.locked(needed - totalStars(snapshot.profile));
  });

  function reveal(faces: Face[] | null) {
    clearTimeout(revealTimer);
    revealed = faces;
    if (faces) revealTimer = setTimeout(() => (revealed = null), REVEAL_MS);
  }

  adapter.onError = (code) => (error = code);
  onDestroy(
    adapter.subscribe((next) => {
      snapshot = next;
      // z. B. wenn ein zweiter Tab die Websitedaten gelöscht hat
      if (view === "game" && !next.game) view = "map";
      error = null;
      now = adapter.elapsed();
      // noch innerhalb der Geste, die den Zug ausgelöst hat
      if (next.game && settings.sound) feedback(next.game.events);
      const peek = next.game?.events.find((event) => event.type === "peek");
      if (peek) peeking = false;
      if (next.game?.events.some((event) => event.type === "won")) celebrate();
      reveal(peek ? peek.below.map((tile) => next.game!.faces[tile]) : null);
      // Chrome entscheidet ohne Rückfrage; nach einem Sieg gibt es etwas zu schützen.
      if (next.reward && !persisted) {
        persisted = true;
        void navigator.storage?.persist?.();
      }
    }),
  );

  function celebrate() {
    celebrating = true;
    clearTimeout(celebrationTimer);
    celebrationTimer = setTimeout(() => (celebrating = false), CELEBRATION_MS);
  }

  /** Eine installierte App bleibt oft über Tage offen. */
  function onVisibility() {
    season = isFestive(new Date());
    today = localDate(new Date());
    syncClock();
    if (!document.hidden) updates.check();
  }

  /** Die Uhr steht, solange das Brett nicht zu sehen ist. */
  function syncClock() {
    if (document.hidden || view !== "game") adapter.pause();
    else adapter.resume();
    now = adapter.elapsed();
  }

  function show(next: View) {
    view = next;
    question = null;
    peeking = false;
    error = null;
    reveal(null);
    syncClock();
  }

  /**
   * Der Verlauf hat höchstens einen Eintrag über der Karte, damit die
   * Zurück-Taste immer zu ihr führt.
   */
  function open(next: Exclude<View, "map">) {
    if (history.state?.view) history.replaceState({ view: next }, "");
    else history.pushState({ view: next }, "");
    show(next);
  }

  function toMap() {
    if (history.state?.view) history.back();
    else show("map");
  }

  function restoreView() {
    const wanted = (history.state?.view ?? "map") as View;
    show(wanted === "game" && !snapshot.game ? "map" : wanted);
  }
  /** Verknüpfungen „Fortsetzen“ und „Daily“ aus dem Manifest */
  function start() {
    const query = new URLSearchParams(location.search);
    const shortcut = ["continue", "daily"].find((name) => query.has(name));
    // sonst spränge auch ein späteres Neuladen wieder in die Partie
    if (shortcut) history.replaceState(history.state, "", location.pathname);
    restoreView();
    if (shortcut === "continue" && running) open("game");
    if (shortcut === "daily") chooseDaily();
  }
  start();

  function begin(chosen: GameMode) {
    open("game");
    const [seed] = crypto.getRandomValues(new Int32Array(1));
    adapter.newGame(chosen, seed);
  }

  /** Startet eine Partie und fragt vorher, wenn eine andere verloren ginge. */
  function choose(chosen: GameMode) {
    if (!running) return begin(chosen);
    question = {
      title: t.discardTitle,
      text: dailyRunning ? `${t.discardText} ${t.discardDaily}` : t.discardText,
      confirm: t.discard,
      yes: () => begin(chosen),
    };
  }

  function chooseLevel(id: string) {
    // Das laufende Level antippen setzt es fort.
    if (running && mode?.type === "campaign" && mode.id === id) open("game");
    else choose({ type: "campaign", id });
  }

  function chooseDaily() {
    today = localDate(new Date());
    const chosen: GameMode = { type: "daily", date: today };
    if (!isModeOpen(snapshot.profile, chosen)) return;
    if (running && mode?.type === "daily" && mode.date === today) open("game");
    else choose(chosen);
  }

  function chooseTimeAttack() {
    choose({ type: "timeAttack", layoutId: layout });
  }

  function chooseBoard(type: "free" | "zen", chosen: LevelId) {
    settings.level = chosen;
    choose({ type, level: chosen, layoutId: layout });
  }

  /** Fragt beim ersten Bonus einer Partie nach, weil er Sterne kostet. */
  function withBonus(kind: Help, then: () => void) {
    if (game!.bonuses > 0) return then();
    question = {
      title: t.bonusTitle(t.helps[kind]),
      text: t.bonusText,
      confirm: t.useBonus,
      yes: () => {
        question = null;
        then();
      },
    };
  }

  const needsBonus = (kind: Help) => game!.budget[kind] === 0 && game!.reserve[kind] > 0;

  function help(kind: Help) {
    error = null;
    if (kind === "peek") {
      if (peeking) peeking = false;
      else if (needsBonus(kind)) withBonus(kind, () => (peeking = true));
      else peeking = true;
      return;
    }
    peeking = false;
    const free = kind === "hint" && game!.hinted;
    if (!free && needsBonus(kind)) {
      withBonus(kind, () => {
        adapter.dispatch({ type: "bonus", help: kind });
        adapter.dispatch({ type: kind });
      });
    } else {
      adapter.dispatch({ type: kind });
    }
  }

  function tap(tile: number) {
    if (game?.status !== "playing") return;
    if (!peeking) return adapter.dispatch({ type: "tap", tile });
    // Der Bonus wird erst eingelöst, wenn es wirklich etwas zu sehen gibt.
    const useful = tilesBelow(getLayout(game.layoutId), game.removed, tile).length > 0;
    if (useful && needsBonus("peek")) adapter.dispatch({ type: "bonus", help: "peek" });
    adapter.dispatch({ type: "peek", tile });
  }

  const ticker = setInterval(() => {
    now = adapter.elapsed();
    today = localDate(new Date());
  }, 250);
  onDestroy(() => {
    clearInterval(ticker);
    clearTimeout(revealTimer);
    clearTimeout(celebrationTimer);
  });

  $effect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.lang = settings.lang;
    if (festive) root.dataset.season = "winter";
    else delete root.dataset.season;
    // Der Standard hat keine Regel; im Winter bestimmt die Jahreszeit den Tisch.
    if (!festive && look.table !== DEFAULT_LOOK.table) root.dataset.table = look.table;
    else delete root.dataset.table;
    if (look.tileBack !== DEFAULT_LOOK.tileBack) root.dataset.tileBack = look.tileBack;
    else delete root.dataset.tileBack;
    const background = getComputedStyle(root).getPropertyValue("--bg").trim();
    const own = festive || root.dataset.table !== undefined;
    themeColor?.setAttribute("content", own ? background : defaultThemeColor);
    saveSettings(settings);
  });
</script>

<svelte:window
  onpopstate={restoreView}
  onstorage={(event) => {
    if (event.key === SAVE_KEY || event.key === null) adapter.reload();
  }}
/>
<svelte:document onvisibilitychange={onVisibility} />

<header>
  <div class="title">
    <h1>Steinpaar</h1>
    {#if view === "game" && game}
      <p>
        {title} ·
        {#if !zen}
          <span data-testid="timer" class:low={clock.low}>{clock.text}</span> ·
        {/if}
        <span aria-live="polite" data-testid="tiles-left">{t.tilesLeft(left)}</span>
      </p>
    {/if}
  </div>
  {#if view === "game"}
    <!-- während der Partie nur ein Punkt, damit nichts das Brett verschiebt -->
    <button
      class="primary"
      class:update={updateReady}
      title={updateReady ? t.updateReady : undefined}
      aria-describedby={updateReady ? "update-hint" : undefined}
      onclick={toMap}
    >
      {t.map}
    </button>
    {#if updateReady}<span id="update-hint" hidden>{t.updateReady}</span>{/if}
  {:else}
    {#if season}
      <button
        class="secondary toggle"
        aria-label={t.festiveDesign}
        aria-pressed={settings.festive}
        onclick={() => (settings.festive = !settings.festive)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" />
        </svg>
      </button>
    {/if}
    <button
      class="secondary toggle"
      aria-label={t.sound}
      aria-pressed={settings.sound}
      onclick={() => (settings.sound = !settings.sound)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 9h4l5-4v14l-5-4H4Z" />
        <path d={settings.sound ? "M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" : "m16 9 6 6m0-6-6 6"} />
      </svg>
    </button>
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
  {/if}
</header>

{#if festive}
  <Garland />
  <Snow />
  {#if celebrating}<Snow burst />{/if}
{/if}

<!-- liegt über der Kopfzeile, damit beim Wählen kein Stein verdeckt wird -->
{#if view === "game" && (error || peeking)}
  <p class="message" role={error ? "alert" : "status"}>
    {error ? t.errors[error] : t.peekPrompt}
  </p>
{/if}

<main>
  {#if snapshot.notice}
    <p class="notice" role="alert">{t.notices[snapshot.notice]}</p>
  {/if}

  {#if updateReady && view !== "game"}
    <p class="notice update-notice" role="status">
      <span>{t.updateReady}</span>
      <button class="primary" onclick={() => updates.apply()}>{t.reload}</button>
    </p>
  {/if}

  {#if view === "map"}
    <CampaignMap
      profile={snapshot.profile}
      {t}
      onlevel={(chosen) => chooseLevel(chosen.id)}
      onfree={() => open("free")}
      onzen={() => open("zen")}
      ontimeattack={() => open("timeAttack")}
      {daily}
      ondaily={chooseDaily}
      onresume={running ? () => open("game") : null}
      onbackup={() => open("backup")}
      due={backupDue}
      {look}
      winter={festive}
      onlook={(kind, id) => Object.assign(settings, { [kind]: id })}
    />
  {:else if view === "backup"}
    <BackupPanel
      profile={snapshot.profile}
      backup={snapshot.backup}
      {t}
      lang={settings.lang}
      onexport={() => adapter.exportProgress()}
      onsaved={(backup) => adapter.markBackedUp(backup)}
      onimport={(profile) => adapter.importProgress(profile)}
      onmap={toMap}
    />
  {:else if view === "free" || view === "zen" || view === "timeAttack"}
    {@const type = view}
    <LevelPicker
      {t}
      profile={snapshot.profile}
      kind={type}
      layoutId={layout}
      last={settings.level}
      onlayout={(id) => (settings.layout = id)}
      onpick={(chosen) => type !== "timeAttack" && chooseBoard(type, chosen)}
      onstart={chooseTimeAttack}
      oncancel={toMap}
    />
  {:else if game && mode && rules}
    {#if game.status !== "won"}
      <div class="stage">
        <Board {game} {t} ontap={tap} />
        {#if revealed}<Reveal faces={revealed} {t} />{/if}
      </div>
    {/if}

    {#if over}
      <ResultPanel
        {game}
        {rules}
        reward={snapshot.reward}
        {t}
        note={lockNote}
        {zen}
        daily={mode.type === "daily"
          ? { ranked: snapshot.ranked, streak: snapshot.profile.daily.streak }
          : null}
        timed={mode.type === "timeAttack"
          ? {
              left: timeLeft(game, game.elapsed)!,
              best: snapshot.profile.timeAttack[mode.layoutId],
            }
          : null}
        onnext={nextOpen ? () => begin({ type: "campaign", id: following!.id }) : null}
        onretry={() => adapter.retry()}
        onnew={mode.type === "daily" ? null : () => begin(mode)}
        onmap={toMap}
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

{#if question}
  <ConfirmDialog
    title={question.title}
    text={question.text}
    confirm={question.confirm}
    cancel={t.cancel}
    onconfirm={question.yes}
    oncancel={() => (question = null)}
  />
{/if}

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

  .toggle svg {
    display: block;
    width: 22px;
    height: 22px;
    margin: auto;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .toggle[aria-pressed="false"] {
    opacity: 0.55;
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

  .low {
    color: var(--text);
    font-weight: 800;
    font-size: 1rem;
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

  .notice {
    margin: 0 12px 10px;
    padding: 10px;
    border: 2px solid var(--accent);
    border-radius: 12px;
  }

  .update-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  button.update {
    position: relative;
  }

  button.update::after {
    content: "";
    position: absolute;
    top: -3px;
    right: -3px;
    width: 12px;
    height: 12px;
    border: 2px solid var(--bg);
    border-radius: 50%;
    background: var(--text);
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
