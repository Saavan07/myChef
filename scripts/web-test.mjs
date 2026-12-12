import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { getPool } = require("../backend/db");
export const base =
  process.env.MYCHEF_SMOKE_BASE_URL || "http://127.0.0.1:4000";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
assert(["localhost", "127.0.0.1"].includes(process.env.DB_HOST));
assert.equal(process.env.DB_NAME, "mychef_local");
export const viewports = [
  { width: 1440, height: 1000 },
  { width: 390, height: 844 },
];
export const password = "disposable-" + randomUUID();
export async function withBrowser(work) {
  const browser = await chromium.launch(
    process.env.MYCHEF_BROWSER_CHANNEL
      ? { channel: process.env.MYCHEF_BROWSER_CHANNEL }
      : {},
  );
  const ids = new Set(),
    db = getPool();
  await mkdir("test-results", { recursive: true });
  const errors = [];
  async function client(viewport, origin = base) {
    const context = await browser.newContext({
      viewport,
      reducedMotion: "reduce",
      locale: "en-US",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    page.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    page.on("response", async (r) => {
      if (
        r.status() === 201 &&
        ["/guest", "/register"].includes(new URL(r.url()).pathname)
      ) {
        const data = await r.json().catch(() => null);
        if (data?.user_id) ids.add(data.user_id);
      }
      if (r.status() >= 400 && r.request().resourceType() === "image")
        errors.push("Missing image " + new URL(r.url()).pathname);
    });
    const api = async (path, method = "GET", data) => {
      const res = await context.request.fetch(origin + path, {
        method,
        data,
        headers: { "X-MyChef-Request": "1" },
      });
      assert(
        res.ok(),
        method +
          " " +
          path +
          " " +
          res.status() +
          " " +
          (res.ok() ? "" : (await res.text()).slice(0, 180)),
      );
      const value = await res.json();
      if (["/register", "/guest"].includes(path)) ids.add(value.user_id);
      return value;
    };
    const dialog = page.getByRole("dialog");
    const button = (name, root = page) =>
      root.getByRole("button", { name, exact: typeof name === "string" });
    const click = async (name, root = page) => button(name, root).click();
    const sheet = async (name) => click(name, dialog);
    const field = (label, root = dialog) =>
      root.getByLabel(label, { exact: typeof label === "string" });
    const text = async (match, root = page) =>
      root
        .getByText(match, { exact: typeof match === "string" })
        .first()
        .waitFor();
    const closed = async () => dialog.waitFor({ state: "hidden" });
    const nav = async (name) => {
      if (
        !["Recipes", "Today", "Shopping", "Planner"].includes(name) &&
        !(await button(name).count())
      )
        await click("More");
      await click(name);
      await closed();
    };
    const layout = async (name, capture = true) => {
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => {
        const issue = (n) => n.scrollWidth > n.clientWidth + 2;
        return [
          document.documentElement,
          ...document.querySelectorAll(
            "dialog[open],.sheet-content,.sheet-body",
          ),
        ]
          .filter(issue)
          .map((x) => [x.className, x.scrollWidth, x.clientWidth]);
      });
      assert.deepEqual(
        overflow,
        [],
        name + " horizontal overflow " + JSON.stringify(overflow),
      );
      if (capture)
        await page.screenshot({
          path: "test-results/" + name + "-" + viewport.width + ".png",
          animations: "disabled",
        });
    };
    return {
      context,
      page,
      api,
      button,
      click,
      sheet,
      field,
      text,
      closed,
      dialog,
      nav,
      layout,
    };
  }
  try {
    await work(client);
    assert.deepEqual(errors, []);
  } catch (error) {
    for (const context of browser.contexts())
      for (const page of context.pages()) {
        console.error(
          page.url(),
          ((await page.locator("dialog[open]").count())
            ? await page.locator("dialog[open]").innerText()
            : await page.locator("body").innerText()
          ).slice(0, 650),
        );
        await page
          .screenshot({
            path: "test-results/failure-" + page.viewportSize().width + ".png",
          })
          .catch(() => {});
      }
    throw error;
  } finally {
    await browser.close();
    for (const id of ids)
      await db.execute("DELETE FROM users WHERE id=?", [id]);
    await db.end();
  }
}
