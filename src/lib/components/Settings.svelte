<script lang="ts">
  import type { Texts } from "../i18n.ts";
  import type { Kind, Look } from "../progression/cosmetics.ts";
  import type { Profile } from "../progression/profile.ts";
  import type { Settings } from "../settings.ts";
  import Appearance from "./Appearance.svelte";

  let {
    settings,
    profile,
    look,
    season,
    winter,
    due,
    t,
    onchange,
    onbackup,
  }: {
    settings: Settings;
    profile: Profile;
    look: Look;
    /** Weihnachtszeit: Erst dann gibt es den Schalter */
    season: boolean;
    winter: boolean;
    /** ungesicherter Fortschritt, an den erinnert werden soll */
    due: boolean;
    t: Texts;
    onchange: (change: Partial<Settings>) => void;
    onbackup: () => void;
  } = $props();

  const state = (on: boolean) => (on ? t.on : t.off);
</script>

<div class="settings">
  <section>
    <h2>{t.settings}</h2>
    {#if due}
      <p class="reminder" role="status">
        <span>{t.backupReminder}</span>
        <button class="primary" onclick={onbackup}>{t.backupNow}</button>
      </p>
    {/if}
    <button
      class="secondary row"
      aria-label={t.sound}
      aria-pressed={settings.sound}
      onclick={() => onchange({ sound: !settings.sound })}
    >
      <span>{t.sound}</span><strong>{state(settings.sound)}</strong>
    </button>
    {#if season}
      <button
        class="secondary row"
        aria-label={t.festiveDesign}
        aria-pressed={settings.festive}
        onclick={() => onchange({ festive: !settings.festive })}
      >
        <span>{t.festiveDesign}</span><strong>{state(settings.festive)}</strong>
      </button>
    {/if}
    <button
      class="secondary"
      onclick={() => onchange({ theme: settings.theme === "light" ? "dark" : "light" })}
    >
      {settings.theme === "light" ? t.darkTheme : t.lightTheme}
    </button>
    <button
      class="secondary"
      onclick={() => onchange({ lang: settings.lang === "de" ? "en" : "de" })}
    >
      {t.switchLanguage}
    </button>
    <Appearance {profile} {look} {winter} {t} onpick={(kind: Kind, id) => onchange({ [kind]: id })} />
    <button class="secondary" onclick={onbackup}>{t.backup}</button>
  </section>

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
  .settings {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 12px 20px;
  }

  section {
    display: grid;
    gap: 10px;
    max-width: 460px;
    margin: 0 auto 20px;
  }

  h2 {
    font-size: 1.05rem;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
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
</style>
