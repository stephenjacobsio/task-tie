import test from "node:test";
import assert from "node:assert/strict";
import { applyTheme, readPreference, resolveTheme, savePreference, THEME_KEY } from "../src/theme.js";

test("System color scheme is used when no valid preference exists", () => {
  assert.equal(resolveTheme(null, true), "dark");
  assert.equal(resolveTheme(null, false), "light");
  assert.equal(resolveTheme("bad", true), "dark");
});

test("Explicit user choice takes priority over system theme", () => {
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("light", true), "light");
});

test("Explicit choice is saved and read on reload", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key,value) => values.set(key,value) };
  assert.equal(readPreference(storage), null);
  assert.equal(savePreference(storage, "dark"), true);
  assert.equal(values.get(THEME_KEY), "dark");
  assert.equal(readPreference(storage), "dark");
  assert.equal(savePreference(storage, "invalid"), false);
  assert.equal(readPreference(storage), "dark");
  assert.equal(savePreference(storage, "light"), true);
  assert.equal(readPreference(storage), "light");
});

test("Blocked storage is handled without breaking appearance", () => {
  const storage = { getItem(){ throw new Error("blocked"); }, setItem(){ throw new Error("blocked"); } };
  assert.equal(readPreference(storage), null);
  assert.equal(savePreference(storage, "dark"), false);
  assert.equal(resolveTheme(readPreference(storage), true), "dark");
});

test("Theme updates document data and browser theme color", () => {
  const meta = { setAttribute(name,value){ this[name]=value; } };
  const document = { documentElement: { dataset: {} }, querySelector: () => meta };
  applyTheme(document,"dark");
  assert.equal(document.documentElement.dataset.theme,"dark");
  assert.equal(meta.content,"#151e2b");
  applyTheme(document,"light");
  assert.equal(document.documentElement.dataset.theme,"light");
  assert.equal(meta.content,"#f7f8fb");
});
