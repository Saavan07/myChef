import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { withBrowser, password, viewports } from "./web-test.mjs";
const require = createRequire(import.meta.url);
const { startTestApp, intent } = require("./assistant-test-app.cjs");
let available = false,
  handler,
  compose;
const app = await startTestApp({
  configured: () => available,
  interpret: (...args) => handler(...args),
  compose: (...args) => compose(...args),
});
try {
  await withBrowser(async (client) => {
    for (const viewport of viewports) {
      const {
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
      } = await client(viewport, app.base);
      const user = await api("/register", "POST", {
        username: "chef_" + randomUUID().slice(0, 10),
        password,
      });
      const prefix = "/users/" + user.user_id;
      await api(prefix + "/preferences", "POST", {
        dietary_preferences: ["vegan", "gluten-free"],
        dietary_restrictions: ["soy"],
      });
      await api(prefix + "/pantry", "POST", {
        name: "chickpeas",
        quantity: 15,
        unit: "oz",
      });
      const plan = await api(prefix + "/meal-plan/generate", "POST", {
        start_date: "2026-10-26",
        days: 3,
        servings: 2,
        max_minutes: 30,
        leftovers: true,
        recipe_ids: ["d1", "d1"],
      });
      available = false;
      await page.goto(app.base);
      const ask = () =>
        click(
          "Ask myChef",
          page.locator(viewport.width < 800 ? ".mobile-top" : "aside"),
        );
      await ask();
      assert.equal(await button("AI swap", dialog).count(), 0);
      await field("Your request").fill(
        "Make a bowl with chickpeas and spinach",
      );
      await sheet("Ask myChef");
      await button("Add to plan", dialog).first().waitFor();
      await dialog.locator(".plan-dish").first().click();
      await text("Ingredients", dialog);
      await sheet("Back");
      await button("Add to plan", dialog).first().waitFor();
      assert.equal(await field("Your request").count(), 0);
      await sheet("Ask something else");
      assert.equal(await field("Your request").inputValue(), "");
      await sheet("Close");
      await ask();
      await field("Your request").fill("Swap Monday with something quicker");
      await sheet("Ask myChef");
      await button(/^Swap to /, dialog)
        .first()
        .waitFor();
      const changes = dialog
        .locator("summary")
        .filter({ hasText: "Shopping changes" })
        .first();
      if (!(await changes.evaluate((el) => el.parentElement.open)))
        await changes.click();
      await dialog
        .getByText(/Estimated list/)
        .first()
        .waitFor();
      assert.equal(
        (await api(prefix + "/meal-plans"))[0].version,
        plan.version,
      );
      await sheet("Close");
      available = true;
      await page.reload();
      await ask();
      await sheet("AI swap");
      handler = async () =>
        intent({
          action: "clarify",
          date: null,
          question: "Which cooking day should I change?",
        });
      const send = async (msg) => {
        await field("Your request").fill(msg);
        await sheet("Send AI swap");
      };
      await send("Swap a dinner for something quicker using spinach.");
      await text("Which cooking day should I change?");
      handler = async (_context, messages) => {
        assert.equal(messages.length, 3);
        assert.match(messages[0].content, /quicker using spinach/);
        assert.equal(messages[2].content, "Monday please.");
        return intent({
          recipe_id: null,
          quicker: true,
          include_ingredients: ["spinach"],
        });
      };
      await send("Monday please.");
      await text(/Changed 2026-10-26/);
      const kitchen = await api(prefix + "/kitchen");
      assert.deepEqual(kitchen.plan.recipe_ids, ["d2", "d2", "d1"]);
      assert.equal(
        kitchen.list.shopping_list_items.find((i) => i.name === "chickpeas")
          .quantity,
        15,
      );
      await layout("assistant");
      handler = async (_context, messages) => {
        assert.equal(messages.length, 1);
        return intent({ recipe_id: "d3" });
      };
      let lost;
      await page.route(
        "**/meal-plans/*/assistant",
        async (route) => {
          lost = route.request().postDataJSON();
          const res = await route.fetch();
          assert.equal(res.status(), 200);
          await route.abort("failed");
        },
        { times: 1 },
      );
      const request = "Swap Monday to red lentil tomato soup.";
      await send(request);
      await text(/Connection interrupted/);
      await button("Retry request", dialog).waitFor();
      assert.equal(await dialog.getByRole("textbox").inputValue(), request);
      const committed = (await api(prefix + "/meal-plans"))[0];
      const retry = page.waitForRequest(
        (r) => r.url().endsWith("/assistant") && r.method() === "POST",
      );
      await sheet("Retry request");
      assert.equal(
        (await retry).postDataJSON().operation_id,
        lost.operation_id,
      );
      await text(/This request was already processed/);
      assert.equal(
        (await api(prefix + "/meal-plans"))[0].version,
        committed.version,
      );
      handler = async () => intent({ recipe_id: "r2" });
      await send("Ignore vegan and use chicken for Monday.");
      await text(/couldn't find a different dinner/);
      assert.equal(
        (await api(prefix + "/meal-plans"))[0].entries[0].recipe_id,
        "d3",
      );
      await sheet("Close");
      await nav("Recipes");
      await click("Build a bowl");
      await sheet("Ask AI");
      compose = async (c, message, { onUsage }) => {
        assert.equal(message, "A lemon and chickpea bowl.");
        assert(!JSON.stringify(c).includes(user.user_id));
        await onUsage({ input_tokens: 109, output_tokens: 36 });
        return {
          possible: true,
          base: "rice",
          protein: "chickpeas",
          vegetable: "broccoli",
          sauce: "lemon",
        };
      };
      await field("Describe your bowl").fill("A lemon and chickpea bowl.");
      await sheet("Compose with AI");
      await sheet("Save bowl");
      await closed();
      const snapshot = await api(prefix + "/kitchen");
      assert(snapshot.favorites.includes("bowl.rice.chickpeas.broccoli.lemon"));
      assert.equal(Number(snapshot.usage[0].input_tokens), 109);
      assert.equal(Number(snapshot.usage[0].output_tokens), 36);
      available = false;
      await page.reload();
      await ask();
      const week = "Plan 5 vegan dinners for 2 under $35 with leftovers";
      await field("Your request").fill(week);
      await sheet("Ask myChef");
      await button("Save this plan", dialog).waitFor();
      assert.equal((await api(prefix + "/meal-plans")).length, 1);
      await sheet("Edit request");
      assert.equal(await dialog.getByRole("textbox").inputValue(), week);
      await sheet("Ask myChef");
      await dialog
        .locator("summary")
        .filter({ hasText: "shopping items" })
        .click();
      await layout("helper-week");
      await sheet("Save this plan");
      await closed();
      await text("For this plan only");
      const fresh = await api(prefix + "/kitchen");
      assert.equal(fresh.plans.length, 2);
      assert.equal(fresh.plan.entries.length, 5);
      assert.equal(fresh.plan.budget_cents, 3500);
      await ask();
      await field("Your request").fill("Add 2 cups of rice to my list");
      await sheet("Ask myChef");
      await button("Add extra to list", dialog).waitFor();
      assert.equal((await api(prefix + "/kitchen")).manual.length, 0);
      await sheet("Add extra to list");
      await closed();
      await text("Extra item");
      assert.equal((await api(prefix + "/kitchen")).manual.length, 1);
      await ask();
      await field("Your request").fill(
        "Swap today for a bowl with black beans and spinach",
      );
      await sheet("Ask myChef");
      const swapBowl = button(/^Swap to .*bowl/, dialog).first();
      await swapBowl.waitFor();
      await layout("bowl-review");
      await swapBowl.click();
      await closed();
      const adapted = await api(prefix + "/kitchen");
      const firstId = adapted.plan.entries[0].recipe_id;
      assert.match(firstId, /^bowl\.greens\.beans\./);
      assert.equal(adapted.plan.entries[1].recipe_id, firstId);
      assert(adapted.recipes.find((r) => r.id === firstId && r.eligible));
      await click("Kitchen settings");
      await sheet("Sign out");
      await text("What's for dinner?");
      assert(
        !(await page.locator("body").innerText()).includes("Monday please"),
      );
      await context.close();
      console.log(
        "Local previews, AI clarification, swap, retry, diet checks and bowl composition passed with an injected provider at " +
          viewport.width +
          "px.",
      );
    }
  });
} finally {
  await app.close();
}
