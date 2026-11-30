import assert from "node:assert/strict";
import { test } from "node:test";
import type { RegisterSWOptions } from "vite-plugin-pwa/types";
import { watchUpdates } from "../src/lib/update.ts";

function setup() {
  const calls = { ready: 0, reload: 0, activate: 0 };
  let hooks: RegisterSWOptions = {};
  const updates = watchUpdates(
    (options) => {
      hooks = options;
      return async () => {
        calls.activate++;
      };
    },
    () => calls.ready++,
    () => calls.reload++,
  );
  return { calls, updates, hooks: () => hooks };
}

test("eine neue Version wird gemeldet, aber nicht geladen", () => {
  const { calls, hooks } = setup();
  hooks().onNeedRefresh!();
  assert.deepEqual(calls, { ready: 1, reload: 0, activate: 0 });
});

test("erst auf Wunsch wird gewechselt und neu geladen", () => {
  const { calls, hooks, updates } = setup();
  hooks().onNeedRefresh!();
  updates.apply();
  assert.deepEqual(calls, { ready: 1, reload: 0, activate: 1 });
  hooks().onNeedReload!();
  assert.equal(calls.reload, 1);
});

test("wechselt ein anderer Tab die Version, lädt dieser nicht von selbst", () => {
  const { calls, hooks, updates } = setup();
  hooks().onNeedReload!();
  assert.deepEqual(calls, { ready: 1, reload: 0, activate: 0 });
  updates.apply();
  assert.deepEqual(calls, { ready: 1, reload: 1, activate: 0 });
});

test("die Nachfrage beim Server verkraftet, offline zu sein", async () => {
  const { hooks, updates } = setup();
  updates.check();
  let asked = 0;
  const registration = { update: async () => Promise.reject(new Error(`offline ${++asked}`)) };
  hooks().onRegisteredSW!("/sw.js", registration as unknown as ServiceWorkerRegistration);
  updates.check();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(asked, 1);
});
