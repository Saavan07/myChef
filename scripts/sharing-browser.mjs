import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { withBrowser, base, password } from "./web-test.mjs";
await withBrowser(async (client) => {
  const owner = await client({ width: 1280, height: 900 });
  const guest = await client({ width: 390, height: 844 });
  const username = () => "cook_" + randomUUID().slice(0, 8);
  const first = username(),
    second = username();
  await owner.page.goto(base);
  await owner.click("Try a sample week");
  await owner.text("Your kitchen");
  await owner.layout("guest");
  await owner.click("Save kitchen", owner.page.locator("main"));
  await owner.field("Username").fill(first);
  await owner.field(/^Password/).fill(password);
  await owner.sheet("Save kitchen");
  await owner.closed();
  await owner.nav("Friends");
  await guest.api("/register", "POST", { username: second, password });
  await owner.field("Exact username", owner.page).fill(second);
  await owner.click("Send request");
  await owner.text("Invite sent");
  await guest.page.goto(base + "#friends");
  await guest.click("Accept");
  await guest.text("Connections updated.");
  await owner.click("Refresh");
  await owner.text("Shares refreshed.");
  await owner.nav("Shopping");
  await owner.click("Share");
  await owner.field("Tip or message").fill("Pick up the rice, please.");
  await owner.sheet("Share with " + second);
  await owner.closed();
  await guest.click("Refresh");
  await guest.text("Pick up the rice, please.");
  await guest.click("Open shared list");
  const box = guest.dialog.getByRole("checkbox").first();
  await box.waitFor();
  const changed = guest.page.waitForResponse(
    (r) => r.url().endsWith("/list") && r.request().method() === "PATCH",
  );
  await box.click();
  assert((await changed).ok());
  await guest.page.locator("dialog input:checked:not(:disabled)").waitFor();
  await guest.layout("shared");
  await guest.sheet("Close");
  await owner.nav("Shopping");
  await owner.page.reload();
  await owner.text(/^1 of \d+ checked/);
  await owner.nav("Recipes");
  await owner.click("Lemon paprika salmon");
  await owner.sheet("Share");
  await owner.field("Tip or message").fill("Try this for dinner.");
  await owner.sheet("Share with " + second);
  await owner.closed();
  await guest.click("Refresh");
  await guest.text("Try this for dinner.");
  await guest.click("Save recipe");
  await guest.text("Recipe saved.");
  const post = guest.page
    .locator("article")
    .filter({ hasText: "Try this for dinner." });
  await post.getByLabel("Reply").fill("Making this tomorrow!");
  await guest.click("Reply", post);
  await guest.text(/Making this tomorrow!/);
  await guest.layout("friends");
  await guest.nav("Recipes");
  await guest.click("Favorites");
  await guest.button("Lemon paprika salmon").waitFor();
  await guest.click("Lemon paprika salmon");
  await guest.sheet("Plan just this meal");
  await guest.sheet("Plan dinner");
  await guest.closed();
  await guest.text("Meal planner");
  await owner.nav("Planner");
  await owner.click("Share a plan code");
  const publicCode = await owner.field("myChef code").inputValue();
  assert.equal(publicCode, "MC1/W/5/2/35/0/n01,n02,d6,n11,r4");
  await owner.sheet("Close");
  await guest.nav("Friends");
  await guest.click("Open a code");
  await guest.field("myChef code").fill(publicCode);
  await guest.sheet("Fewer people");
  await guest.sheet("Preview code");
  await guest.text(/5 dinners for 1/);
  await guest.layout("portable");
  await guest.sheet("Save my copy");
  await guest.closed();
  assert.equal(await guest.page.locator(".plan-row").count(), 5);
  await guest.nav("Shopping");
  await guest.click("Find a cheaper swap");
  await guest.text(/to save an estimated/, guest.dialog);
  await guest.dialog
    .locator("summary")
    .filter({ hasText: "Shopping changes" })
    .click();
  await guest.text(/Estimated list/, guest.dialog);
  await guest.layout("cheaper");
  await guest.sheet(/^Swap to /);
  await guest.closed();
  await guest.text("Meal planner");
  await owner.nav("Friends");
  await owner.click("Refresh");
  await owner.text(/Making this tomorrow!/);
  await owner.click("Open shared list");
  await owner.dialog.getByRole("checkbox").first().waitFor();
  await guest.nav("Friends");
  guest.page.once("dialog", (d) => d.accept());
  await guest.click("Block");
  await guest.text("Blocked");
  // Keep the list visible and wait for its five-second poll. Revocation may
  // have already removed the refresh button before the other tab returns.
  await owner.page.bringToFront();
  await owner.dialog
    .getByText(/connection or share is unavailable/)
    .waitFor({ timeout: 30000 });
  assert.equal(await owner.dialog.getByRole("checkbox").count(), 0);
  console.log(
    "Two browser sessions passed guest conversion, friend requests, live list collaboration, replies, recipe adoption and access revocation.",
  );
  const { context, page, click, text, nav, dialog, layout } = guest;
  await nav("Today");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cache = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (name) =>
        (await (await caches.open(name)).keys()).map(
          (r) => new URL(r.url).pathname,
        ),
      ),
    ),
  );
  assert(cache.flat().includes("/catalog"));
  assert(!cache.flat().some((p) => /^\/(session|users|stores|guest)/.test(p)));
  await context.setOffline(true);
  await page.reload();
  await text(/Offline recipe book/);
  assert(!(await page.locator("body").innerText()).includes(second));
  await nav("Recipes");
  await click("Lemon paprika salmon");
  await text("Ingredients", dialog);
  await page.waitForFunction(
    () => document.querySelector(".detail-top img")?.naturalWidth > 0,
  );
  await layout("offline");
  await click("Close", dialog);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Kitchen settings" }).waitFor();
  console.log(
    "Offline reload showed the public recipe book without account data. Reconnection restored the kitchen.",
  );
});
