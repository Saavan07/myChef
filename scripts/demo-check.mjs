import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

// Load the same single file a reviewer opens after unzipping. Disable the
// network from the first navigation, and never connect to a MySQL server.
const browser = await chromium.launch(
  process.env.MYCHEF_BROWSER_CHANNEL
    ? { channel: process.env.MYCHEF_BROWSER_CHANNEL }
    : {},
);
await mkdir("test-results", { recursive: true });
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 1000 },
      offline: true,
      locale: "en-US",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 300));
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text().slice(0, 300));
        console.error(errors.at(-1));
      }
    });
    page.on("request", (r) => {
      if (!r.url().startsWith("data:")) requests.push(r.url());
    });
    const dialog = page.getByRole("dialog");
    const button = (name, root = page) =>
      root
        .getByRole("button", { name, exact: typeof name === "string" })
        .first();
    const sheet = (name) => button(name, dialog).click();
    const match = (value, root = page) =>
      root
        .getByText(value, { exact: typeof value === "string" })
        .first()
        .waitFor();
    const field = (name) => dialog.getByLabel(name, { exact: true });
    const ask = async (message) => {
      await button("Ask myChef", page.locator(".guest-banner")).click();
      await field("Your request").fill(message);
      await sheet("Ask myChef");
    };
    const screen = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 2,
        ),
        true,
      );
      await page.screenshot({
        path: "test-results/demo-" + name + "-" + width + ".png",
      });
    };
    try {
      await page.goto(new URL("../dist/myChef.html", import.meta.url).href);
      await match("Your kitchen");
      await page.locator(".hero-image").evaluate((img) => img.decode());
      await screen("today");
      await ask("Plan 3 vegan dinners for 2 under $20 with leftovers");
      await sheet("Save this plan");
      await match("For this plan only");
      assert.equal(await page.locator(".plan-row").count(), 3);
      await button("Today").click();
      await ask("Swap today for a different dinner");
      const changes = dialog
        .locator("summary")
        .filter({ hasText: "Shopping changes" })
        .first();
      if (!(await changes.evaluate((el) => el.parentElement.open)))
        await changes.click();
      await match(/Estimated list/, dialog);
      await sheet(/^Swap to /);
      await dialog.waitFor({ state: "hidden" });
      await button("Shopping").click();
      await match("Add extra");
      await screen("groceries");
      await button("Today").click();
      await button("Start cooking").click();
      await match("Cooking companion");
      await field("Cooking command").fill("Set a timer for five minutes");
      await sheet("Ask cooking companion");
      await button("Clear timer", dialog).waitFor();
      await sheet("Next step");
      await match(/^Step 2 of/i, dialog);
      await sheet("Close");
      await button("Resume cooking").click();
      await match(/^Step 2 of/i, dialog);
      await sheet("Clear timer");
      for (let i = 0; i < 12; i++) {
        await dialog.locator(".step-box button.primary:enabled").waitFor();
        if (await button("Finish cooking", dialog).count()) break;
        await sheet("Next step");
      }
      await sheet("Finish cooking");
      await field("Private notes").fill("Added a little more lemon.");
      await sheet("Record dinner");
      await match("Saved to your journal");
      await sheet("Photo & journal");
      await match(/Photo uploads are available/);
      await sheet("Close");
      await button("Planner").click();
      await button("Share a plan code").click();
      const code = await field("myChef code").inputValue();
      assert(code.startsWith("MC1/W/3/2/30/1/"));
      await sheet("Close");
      if (width === 390) await button("More").click();
      await button("Friends").click();
      await button("Open a code").click();
      await field("myChef code").fill(code);
      await sheet("Preview code");
      await sheet("Save my copy");
      await dialog.waitFor({ state: "hidden" });
      await match("Meal planner");
      assert.equal(await page.locator(".plan-row").count(), 3);
      await page.reload();
      await page.locator(".plan-row").first().waitFor();
      assert.equal(await page.locator(".plan-row").count(), 5);
      const url = new URL("../dist/myChef.html", import.meta.url).href;
      assert.deepEqual(
        [...new Set(requests.map((r) => r.split("#")[0]))],
        [url],
      );
      assert.deepEqual(errors, []);
      console.log(
        "Offline file demo passed at " +
          width +
          "px. Plan, swap, shop, timer, resume, journal and reset. Zero network requests.",
      );
    } catch (error) {
      console.log((await page.locator("body").innerText()).slice(0, 1100));
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
