<script lang="ts">
  /** Auswahl der Tisch- und Randfarben; Gesperrtes nennt seine Bedingung. */
  import type { Texts } from "../i18n.ts";
  import { COSMETICS, isUnlocked, type Kind, type Look } from "../progression/cosmetics.ts";
  import type { Profile } from "../progression/profile.ts";

  let {
    profile,
    look,
    winter,
    t,
    onpick,
  }: {
    profile: Profile;
    look: Look;
    /** das Weihnachtsdesign bestimmt gerade den Tisch */
    winter: boolean;
    t: Texts;
    onpick: (kind: Kind, id: string) => void;
  } = $props();

  const KINDS: readonly Kind[] = ["table", "tileBack"];
</script>

<details>
  <summary>{t.appearance}</summary>
  {#each KINDS as kind (kind)}
    <fieldset>
      <legend>{t.lookKinds[kind]}</legend>
      {#if kind === "table" && winter}<p>{t.winterTable}</p>{/if}
      <ul>
        {#each COSMETICS[kind] as item (item.id)}
          {@const open = isUnlocked(profile, item)}
          <li>
            <button
              disabled={!open}
              aria-pressed={look[kind] === item.id}
              data-look="{kind}:{item.id}"
              onclick={() => onpick(kind, item.id)}
            >
              <span
                class="swatch {kind}"
                data-table={kind === "table" ? item.id : undefined}
                data-tile-back={kind === "tileBack" ? item.id : undefined}
                aria-hidden="true"
              ></span>
              <strong>{t.looks[item.id]}</strong>
              {#if !open && item.requires}<small>{t.requirement(item.requires)}</small>{/if}
            </button>
          </li>
        {/each}
      </ul>
    </fieldset>
  {/each}
</details>

<style>
  summary {
    min-height: 44px;
    align-content: center;
    cursor: pointer;
    font-weight: 700;
  }

  fieldset {
    border: none;
    margin-bottom: 10px;
  }

  legend {
    margin-bottom: 6px;
    color: var(--muted);
    font-size: 0.85rem;
  }

  p {
    margin-bottom: 6px;
    font-size: 0.85rem;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    list-style: none;
  }

  li {
    display: flex;
  }

  button {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: 4px;
    width: 100%;
    padding: 8px 2px;
    background: var(--surface);
    color: var(--on-surface);
    border: 3px solid transparent;
    font-size: 0.85rem;
  }

  button[aria-pressed="true"] {
    border-color: var(--accent);
  }

  button:disabled {
    opacity: 0.55;
    cursor: default;
  }

  small {
    font-size: 0.7rem;
    line-height: 1.2;
  }

  .swatch {
    width: 30px;
    height: 40px;
    border-radius: 6px;
  }

  .swatch.table {
    background: var(--bg);
    border: 2px solid var(--on-surface);
  }

  .swatch.tileBack {
    width: 26px;
    height: 35px;
    margin: 0 4px 5px 0;
    background: #fdf8e8;
    border: 1px solid var(--tile-border);
    box-shadow:
      2px 2px 0 var(--tile-edge),
      4px 4px 0 var(--tile-edge-dark);
  }
</style>
