/**
 * Fortschritt als Datei sichern und zurückholen. Eine importierte Datei ist
 * nicht vertrauenswürdig: Größe, Kennung, Prüfsumme und jedes Feld werden geprüft.
 */
import type { Profile } from "../progression/profile.ts";
import { isRecord, readProfile, SCHEMA, upgrade, type Backup } from "./schema.ts";

export const FILE_KIND = "steinpaar-progress";
/** Weit mehr, als alle Level je belegen */
export const MAX_FILE_BYTES = 100_000;
const REMIND_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

export const IMPORT_ERRORS = ["tooLarge", "notSave", "newer", "damaged"] as const;
export type ImportError = (typeof IMPORT_ERRORS)[number];

export type ImportResult =
  | { ok: true; profile: Profile; exportedAt: number }
  | { ok: false; error: ImportError };

/** FNV-1a: erkennt beschädigte Dateien. Kein Schutz gegen Schummeln. */
function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function createExport(profile: Profile, exportedAt: number): string {
  const body = { kind: FILE_KIND, schema: SCHEMA, exportedAt, profile };
  return JSON.stringify({ ...body, checksum: checksum(JSON.stringify(body)) });
}

export function exportFileName(exportedAt: number): string {
  const date = new Date(exportedAt);
  const two = (n: number) => String(n).padStart(2, "0");
  return `steinpaar-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

export function readExport(text: string): ImportResult {
  const fail = (error: ImportError): ImportResult => ({ ok: false, error });
  if (text.length > MAX_FILE_BYTES) return fail("tooLarge");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return fail("notSave");
  }
  if (!isRecord(value) || value.kind !== FILE_KIND || typeof value.schema !== "number") {
    return fail("notSave");
  }
  if (value.schema > SCHEMA) return fail("newer");
  const { checksum: expected, ...body } = value;
  if (expected !== checksum(JSON.stringify(body))) return fail("damaged");
  const current = upgrade(body) as Record<string, unknown>;
  const profile = current.schema === SCHEMA ? readProfile(current.profile) : null;
  const { exportedAt } = body;
  if (!profile || !Number.isSafeInteger(exportedAt)) return fail("damaged");
  return { ok: true, profile, exportedAt: exportedAt as number };
}

/** Erinnern, wenn es seit über zwei Wochen ungesicherten Fortschritt gibt. */
export function isBackupDue(profile: Profile, backup: Backup | null, now: number): boolean {
  return backup !== null && profile.xp > backup.xp && now - backup.at > REMIND_AFTER_MS;
}
