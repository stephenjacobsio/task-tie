// Real browser smoke against a disposable, local Task Tie instance.
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

if (process.env.TASKTIE_TEST_DB_DISPOSABLE !== "1")
  throw new Error("Use a disposable test database.");
const base = new URL(process.env.TASKTIE_UI_BASE || "http://127.0.0.1:5030");
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
  throw new Error("This test is limited to a loopback test instance.");

function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes = [];
  let buffer = 0, bits = 0;
  for (const c of secret) {
    buffer = (buffer << 5) | alphabet.indexOf(c);
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((buffer >> bits) & 255); }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigInt64BE(BigInt(step));
  const digest = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  return String((digest.readUInt32BE(digest[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true, args: ["--no-sandbox"],
});
const context = await browser.newContext({ viewport: {width: 390, height: 844}, acceptDownloads: true });
const page = await context.newPage();
const password = "Disposable-browser-test-123";
const email = `mfa-browser-${randomUUID()}@example.invalid`;
const external = [];
page.on("request", request => {
  if (request.url().startsWith("http") && new URL(request.url()).origin !== base.origin)
    external.push(request.url());
});
const button = name => page.getByRole("button", {name, exact: true});
const wait = locator => locator.waitFor({ state:"visible" });
async function security() {
  await button("Account menu").click();
  await button("Security settings").click();
  await wait(page.getByRole("heading", {name:"Account security", exact:true}));
}
async function signout() {
  await button("Account menu").click();
  await button("Sign out").click();
  await wait(page.getByRole("heading", {name:"Welcome back"}));
}
async function passwordLogin() {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", {exact:true}).fill(password);
  await button("Sign in").click();
}
try {
  await page.goto(base.href);
  await button("Create an account").click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", {exact:true}).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create account").click();
  await wait(button("Account menu"));
  await security();
  await button("Set up two-factor authentication").click();
  await page.getByLabel("Current password").fill(password);
  await button("Continue").click();
  await wait(page.getByAltText("Authenticator setup QR code"));
  assert.equal(await page.getByAltText("Authenticator setup QR code").getAttribute("src").then(src=>src.startsWith("data:image/png")), true);
  const secret = await page.getByLabel("Manual setup key").inputValue();
  await page.getByLabel("Authenticator code").fill(totp(secret));
  await button("Enable two-factor authentication").click();
  const recovery = page.getByRole("list", {name:"Recovery codes"});
  await wait(recovery);
  const codes = await recovery.locator("li").allTextContents();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  assert.equal(await button("Close dialog").isDisabled(), true);
  await page.keyboard.press("Escape");
  assert.equal(await recovery.isVisible(), true);
  const downloadPromise = page.waitForEvent("download");
  await button("Download codes").click();
  const download = await downloadPromise;
  assert.equal(download.suggestedFilename(), "task-tie-recovery-codes.txt");
  const downloaded = await readFile(await download.path(), "utf8");
  assert.ok(codes.every(value=>downloaded.includes(value)));
  await button("I've saved my codes").click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth), true);
  await signout();
  await passwordLogin();
  await wait(page.getByRole("heading", {name:"Verify your sign-in"}));
  assert.equal(await page.getByLabel("Password", {exact:true}).count(), 0);
  assert.equal((await page.request.get(new URL("/api/workspace", base).href)).status(), 401);
  await page.getByLabel("Verification code").fill(codes[0]);
  await button("Verify code").click();
  await wait(button("Account menu"));
  await page.setViewportSize({width:1280,height:800});
  await security();
  await wait(page.getByText("9 unused recovery codes remaining."));
  await button("Turn off two-factor authentication").click();
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("Verification code").fill(codes[1]);
  await button("Disable two-factor authentication").click();
  await wait(page.getByText("Disabled", {exact:true}));
  await button("Close dialog").click();
  await signout();
  await passwordLogin();
  await wait(button("Account menu"));
  assert.equal(await page.getByRole("heading", {name:"Verify your sign-in"}).count(), 0);
  assert.deepEqual(external, [], "QR and sign-in must not send requests outside Task Tie");
  console.log("Chromium MFA smoke passed: mobile registration, local QR, recovery download and acknowledgement, password-only gate, recovery sign-in, desktop security settings, disable and ordinary sign-in.");
} finally {
  await browser.close();
}
