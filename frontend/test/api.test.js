import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/api.js";

test("Bulk clear uses the workspace-wide completed-only DELETE endpoint", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ deletedCount: 2 }), { status: 200 }),
  );
  assert.deepEqual(await api.clearCompleted(), { deletedCount: 2 });
  assert.deepEqual(fetch.mock.calls[0].arguments, ["/api/tasks/completed", { method: "DELETE" }]);
});

test("Individual deletion remains separate and bulk errors are reported", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/completed")
      ? new Response(JSON.stringify({ error: "Unable to clear" }), { status: 500 })
      : new Response(null, { status: 204 }),
  );
  assert.equal(await api.deleteTask("example-id"), null);
  assert.deepEqual(fetch.mock.calls[0].arguments, ["/api/tasks/example-id", { method: "DELETE" }]);
  await assert.rejects(api.clearCompleted(), /Unable to clear/);
});
