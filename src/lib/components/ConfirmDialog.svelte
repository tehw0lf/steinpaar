<script lang="ts">
  let {
    title,
    text,
    confirm,
    cancel,
    onconfirm,
    oncancel,
  }: {
    title: string;
    text: string;
    confirm: string;
    cancel: string;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();

  /** `showModal` sperrt den Rest der Seite und fängt Escape bzw. Zurück ab. */
  const modal = (dialog: HTMLDialogElement) => dialog.showModal();
</script>

<dialog {@attach modal} aria-labelledby="confirm-title" oncancel={oncancel}>
  <h2 id="confirm-title">{title}</h2>
  <p>{text}</p>
  <div>
    <button class="secondary" onclick={oncancel}>{cancel}</button>
    <button class="primary" onclick={onconfirm}>{confirm}</button>
  </div>
</dialog>

<style>
  dialog {
    margin: auto;
    width: min(340px, 90vw);
    padding: 18px;
    border: none;
    border-radius: 16px;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
  }

  dialog::backdrop {
    background: rgba(0, 0, 0, 0.55);
  }

  h2 {
    font-size: 1.15rem;
  }

  p {
    margin: 10px 0 16px;
  }

  div {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
</style>
