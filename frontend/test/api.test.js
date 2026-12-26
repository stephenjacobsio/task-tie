import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/api.js";

test("Bulk clear uses the workspace-wide completed-only DELETE endpoint", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ deletedCount: 2 }), { status: 200 }),
  );
  assert.deepEqual(await api.clearCompleted(), { deletedCount: 2 });
  assert.deepEqual(fetch.mock.calls[0].arguments, ["/api/tasks/completed", { method: "DELETE", headers: {}, credentials: "same-origin" }]);
});

test("Individual deletion remains separate and bulk errors are reported", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/completed")
      ? new Response(JSON.stringify({ error: "Unable to clear" }), { status: 500 })
      : new Response(null, { status: 204 }),
  );
  assert.equal(await api.deleteTask("example-id"), null);
  assert.deepEqual(fetch.mock.calls[0].arguments, ["/api/tasks/example-id", { method: "DELETE", headers: {}, credentials: "same-origin" }]);
  await assert.rejects(api.clearCompleted(), /Unable to clear/);
});

test("Session token is attached to authenticated mutations and cleared on logout", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/session") ? new Response(JSON.stringify({user: null, csrfToken: "test-token"})) :
    new Response(null, { status: 204 }));
  await api.session();
  await api.login({email:"test@example.invalid",password:"test-only-password"});
  assert.equal(fetch.mock.calls[1].arguments[1].headers["X-CSRF-TOKEN"], "test-token");
  await api.logout();
  await api.deleteTask("id");
  assert.deepEqual(fetch.mock.calls[3].arguments[1].headers, {});
});
