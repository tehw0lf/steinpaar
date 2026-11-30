/**
 * Lizenzhinweise der ausgelieferten Bibliotheken. Vite sammelt die ins Bundle
 * übernommenen Pakete; die Workbox-Laufzeit baut `vite-plugin-pwa` getrennt in
 * den Service Worker, sie wird deshalb hier angehängt.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

export const LICENSE_FILE = "licenses.txt";

/** Pakete der Workbox-Laufzeit; ein Browser-Test vergleicht sie mit dem Build. */
const SERVICE_WORKER_PACKAGES = [
  "workbox-core",
  "workbox-precaching",
  "workbox-routing",
  "workbox-strategies",
];

function notice(root: string, name: string): string {
  const folder = join(root, "node_modules", name);
  const { version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const text = readFileSync(join(folder, "LICENSE"), "utf8").trim();
  return `\n## ${name} - ${version} (${license})\n\n${text}\n`;
}

export function serviceWorkerLicenses(): Plugin {
  let root = "";
  let outDir = "";
  return {
    name: "steinpaar:service-worker-licenses",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = join(config.root, config.build.outDir);
    },
    // vor `closeBundle`, damit der Service Worker die fertige Datei vormerkt
    writeBundle() {
      const notices = SERVICE_WORKER_PACKAGES.map((name) => notice(root, name));
      appendFileSync(join(outDir, LICENSE_FILE), notices.join(""));
    },
  };
}
