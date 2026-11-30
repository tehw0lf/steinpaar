<script lang="ts">
  import { getLayout } from "../engine/layouts/index.ts";
  import { canShuffle, canUndo } from "../engine/status.ts";
  import { HELPS, type GameState, type Help } from "../engine/types.ts";
  import type { Texts } from "../i18n.ts";

  let {
    game,
    t,
    peeking,
    onhelp,
  }: { game: GameState; t: Texts; peeking: boolean; onhelp: (help: Help) => void } = $props();

  // Nur bei geändertem Brett neu prüfen, nicht bei jedem Antippen.
  const removed = $derived(game.removed);
  const shuffles = $derived(game.budget.shuffle);
  const shufflable = $derived(
    canShuffle(getLayout(game.layoutId), {
      removed,
      budget: { hint: 0, undo: 0, peek: 0, shuffle: shuffles },
    }),
  );

  const stock = (help: Help) => game.budget[help] + game.reserve[help] > 0;
  const usable = $derived<Record<Help, boolean>>({
    // ein sichtbarer Hinweis lässt sich kostenlos erneut zeigen
    hint: game.status === "playing" && (stock("hint") || game.hinted !== null),
    undo: canUndo(game),
    peek: game.status === "playing" && stock("peek"),
    shuffle: shufflable,
  });
  /** Eigene Strichsymbole statt Emojis, die von der Schrift des Geräts abhängen. */
  const ICONS: Record<Help, string> = {
    hint: "M9 17h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3Z",
    undo: "M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3",
    peek: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 21 21",
    shuffle: "M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3",
  };
</script>

<div class="toolbar" role="toolbar" aria-label={t.toolbar}>
  {#each HELPS as help (help)}
    {@const endless = help === "undo" && game.endlessUndo}
    {@const bonus = !endless && game.budget[help] === 0 && game.reserve[help] > 0}
    <button
      class:active={help === "peek" && peeking}
      disabled={!usable[help]}
      aria-pressed={help === "peek" ? peeking : undefined}
      aria-label={endless
        ? t.endlessLabel(t.helps[help])
        : bonus
          ? t.bonusLabel(t.helps[help], game.reserve[help])
          : t.helpLabel(t.helps[help], game.budget[help])}
      data-help={help}
      onclick={() => onhelp(help)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICONS[help]} /></svg>
      <span class="name">{t.helps[help]}</span>
      <span class="count" class:bonus>
        {endless ? "∞" : bonus ? `+${game.reserve[help]}` : game.budget[help]}
      </span>
    </button>
  {/each}
</div>

<style>
  .toolbar {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    padding: 8px 10px;
  }

  button {
    position: relative;
    display: grid;
    justify-items: center;
    padding: 6px 2px;
    background: var(--surface);
    color: var(--on-surface);
  }

  button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .active {
    background: var(--accent);
    color: var(--accent-text);
  }

  svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .name {
    font-size: 0.8rem;
  }

  .count.bonus {
    padding: 0 4px;
    border-radius: 6px;
    background: var(--accent);
    color: var(--accent-text);
  }

  .count {
    position: absolute;
    top: 2px;
    right: 6px;
    font-size: 0.8rem;
    font-weight: 800;
  }
</style>
