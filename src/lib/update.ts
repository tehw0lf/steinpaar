/**
 * Neue Versionen werden gemeldet, nicht eigenmächtig geladen: Neu geladen wird
 * erst, wenn der Spieler es auslöst.
 */
import type { RegisterSWOptions } from "vite-plugin-pwa/types";

type Register = (options: RegisterSWOptions) => (reloadPage?: boolean) => Promise<void>;

export interface Updates {
  /** auf die neue Version wechseln und neu laden */
  apply(): void;
  /** beim Server nachfragen; eine installierte App bleibt oft über Tage offen */
  check(): void;
}

export function watchUpdates(register: Register, onReady: () => void, reload: () => void): Updates {
  let accepted = false;
  let switched = false;
  let registration: ServiceWorkerRegistration | undefined;
  const activate = register({
    onNeedRefresh: onReady,
    // Der neue Service Worker hat übernommen, ggf. aus einem zweiten Tab.
    onNeedReload() {
      switched = true;
      if (accepted) reload();
      else onReady();
    },
    onRegisteredSW(_url, found) {
      registration = found;
    },
  });
  return {
    apply() {
      accepted = true;
      if (switched) reload();
      else void activate();
    },
    check() {
      // offline schlägt die Nachfrage fehl; der nächste Versuch folgt später
      registration?.update().catch(() => {});
    },
  };
}
