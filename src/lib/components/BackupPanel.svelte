<script lang="ts">
  import type { Lang, Texts } from "../i18n.ts";
  import { playerLevel, totalStars, type Profile } from "../progression/profile.ts";
  import type { Backup } from "../storage/schema.ts";
  import {
    exportFileName,
    MAX_FILE_BYTES,
    readExport,
    type ImportError,
  } from "../storage/transfer.ts";
  import ConfirmDialog from "./ConfirmDialog.svelte";

  let {
    profile,
    backup,
    t,
    lang,
    onexport,
    onsaved,
    onimport,
    onmap,
  }: {
    profile: Profile;
    backup: Backup | null;
    t: Texts;
    lang: Lang;
    onexport: () => { text: string; backup: Backup };
    onsaved: (backup: Backup) => void;
    onimport: (profile: Profile) => boolean;
    onmap: () => void;
  } = $props();

  type Message = { error: ImportError } | { done: "exported" | "shared" | "imported" };

  let message = $state.raw<Message | null>(null);
  let pending = $state.raw<{ profile: Profile; exportedAt: number } | null>(null);
  let storage = $state<keyof Texts["storageState"]>("unknown");

  void navigator.storage?.persisted?.().then((kept) => {
    storage = kept ? "protected" : "unprotected";
  });

  const asFile = (text: string, name: string) =>
    new File([text], name, { type: "application/json" });
  /** Nur anbieten, wenn der Browser eine solche Datei auch teilen kann. */
  const shareable = navigator.canShare?.({ files: [asFile("{}", "steinpaar.json")] }) ?? false;

  // Vor der ersten Sicherung steht in `backup` nur der Beginn mit 0 XP.
  const savedOn = $derived(backup && backup.xp > 0 ? day(backup.at) : null);

  function day(time: number): string {
    return new Date(time).toLocaleDateString(lang, { dateStyle: "medium" });
  }

  function download() {
    const { text, backup } = onexport();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(asFile(text, exportFileName(backup.at)));
    link.download = exportFileName(backup.at);
    link.click();
    // erst freigeben, wenn der Browser den Download übernommen hat
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    onsaved(backup);
    message = { done: "exported" };
  }

  async function share() {
    const { text, backup } = onexport();
    try {
      await navigator.share({ files: [asFile(text, exportFileName(backup.at))] });
      onsaved(backup);
      message = { done: "shared" };
    } catch {
      /* abgebrochen: gilt nicht als gesichert */
    }
  }

  async function choose(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    message = null;
    // dieselbe Datei soll sich erneut wählen lassen
    const read = async () =>
      file.size > MAX_FILE_BYTES
        ? ({ ok: false, error: "tooLarge" } as const)
        : readExport(await file.text());
    const result = await read().catch(() => ({ ok: false, error: "damaged" }) as const);
    input.value = "";
    if (result.ok) pending = result;
    else message = { error: result.error };
  }

  function replace() {
    const chosen = pending!;
    pending = null;
    if (onimport(chosen.profile)) message = { done: "imported" };
    else message = { error: "newer" };
  }

  const standing = (p: Profile) => t.standing(playerLevel(p.xp).level, totalStars(p));
</script>

<section class="backup" aria-labelledby="backup-title">
  <h2 id="backup-title">{t.backup}</h2>
  <p>{t.backupIntro}</p>
  <p><strong>{standing(profile)}</strong><br />{t.lastBackup(savedOn)}</p>
  <div class="actions">
    <button class="primary" onclick={download}>{t.exportFile}</button>
    {#if shareable}<button class="secondary" onclick={share}>{t.shareFile}</button>{/if}
    <label class="file">
      {t.importFile}
      <input type="file" accept=".json,application/json" onchange={choose} />
    </label>
  </div>
  {#if message}
    <p class="message" role={"error" in message ? "alert" : "status"}>
      {"error" in message ? t.importErrors[message.error] : t[message.done]}
    </p>
  {/if}
  <p class="storage">{t.storageState[storage]}</p>
  <button class="secondary" onclick={onmap}>{t.map}</button>
</section>

{#if pending}
  <ConfirmDialog
    title={t.importTitle}
    text={t.importText(
      day(pending.exportedAt),
      playerLevel(pending.profile.xp).level,
      totalStars(pending.profile),
      standing(profile),
    )}
    confirm={t.replace}
    cancel={t.cancel}
    onconfirm={replace}
    oncancel={() => (pending = null)}
  />
{/if}

<style>
  .backup {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: grid;
    align-content: start;
    justify-items: start;
    gap: 14px;
    width: 100%;
    max-width: 460px;
    margin: 0 auto;
    padding: 0 12px 20px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .file {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 12px;
    background: var(--surface);
    color: var(--on-surface);
    cursor: pointer;
  }

  .file:focus-within {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }

  /* unsichtbar, aber weiter mit der Tastatur erreichbar */
  input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .message {
    padding: 10px;
    border: 2px solid var(--accent);
    border-radius: 12px;
  }

  .storage {
    color: var(--muted);
    font-size: 0.85rem;
  }
</style>
