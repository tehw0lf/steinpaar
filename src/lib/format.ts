/** Millisekunden als m:ss */
export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Restzeit eines Countdowns, aufgerundet: 0:00 erst, wenn nichts mehr übrig ist. */
export function formatRemaining(ms: number): string {
  return formatTime(Math.max(0, Math.ceil(ms / 1000) * 1000));
}
