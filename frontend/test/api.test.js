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

test("Only a rejected authentication CSRF token retries once with a fresh token", async (context) => {
  let authCalls=0;
  const fetch=context.mock.method(globalThis,"fetch",async(url)=>{
    if(url.endsWith("/session")) return new Response(JSON.stringify({user:null,csrfToken:"fresh"}));
    if(++authCalls===1) return new Response(JSON.stringify({code:"csrf_invalid",error:"Expired token"}),{status:400});
    return new Response(JSON.stringify({id:"test",email:"qa@example.invalid"}));
  });
  await api.register({email:"qa@example.invalid",password:"test-only-password"});
  assert.equal(authCalls,2);
  assert.equal(fetch.mock.calls[2].arguments[1].headers["X-CSRF-TOKEN"],"fresh");
  await api.session();
});
test("Ordinary registration errors do not retry or discard the response", async (context)=>{
  const fetch=context.mock.method(globalThis,"fetch",async()=>new Response(JSON.stringify({error:"Unable to create account."}),{status:400}));
  await assert.rejects(api.register({email:"qa@example.invalid",password:"test-only-password"}),/Unable to create account/);
  assert.equal(fetch.mock.calls.length,1);
});

test("Favorites use explicit idempotent updates without editing project or tag details", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  assert.equal(await api.setProjectFavorite("project-id", true), null);
  assert.equal(await api.setTagFavorite("tag-id", false), null);
  assert.deepEqual(fetch.mock.calls.map(call => [call.arguments[0], call.arguments[1].method, JSON.parse(call.arguments[1].body)]), [
    ["/api/projects/project-id/favorite", "PUT", { isFavorite: true }],
    ["/api/tags/tag-id/favorite", "PUT", { isFavorite: false }],
  ]);
});

test("Two-factor sign-in uses a separate verification request and never repeats the password", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async url => new Response(JSON.stringify(
    url.endsWith("/login") ? {requiresTwoFactor:true} : {id:"test",email:"qa@example.invalid"})));
  assert.deepEqual(await api.login({email:"qa@example.invalid",password:"test-only-password"}), {requiresTwoFactor:true});
  await api.verifyFactor({code:"123456"});
  assert.equal(fetch.mock.calls[1].arguments[0], "/api/auth/mfa/verify");
  assert.deepEqual(JSON.parse(fetch.mock.calls[1].arguments[1].body), {code:"123456"});
});

test("Recovery codes survive failed session-token refresh after successful enablement", async context => {
  const fetch = context.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith("/session")) throw new Error("Temporary network failure");
    return new Response(JSON.stringify({enabled:true, recoveryCodes:["test-recovery-code"]}));
  });
  const result = await api.mfaEnable({password:"test-only-password",enrollment:"enrollment",code:"123456"});
  assert.deepEqual(result.recoveryCodes, ["test-recovery-code"]);
  assert.equal(fetch.mock.calls[0].arguments[0], "/api/auth/mfa/enable");
  assert.equal(fetch.mock.calls[1].arguments[0], "/api/auth/session");
});
