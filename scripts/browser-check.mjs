import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { withBrowser, password, base, viewports } from "./web-test.mjs";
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
    } = await client(viewport);
    const username = "kitchen_" + randomUUID().slice(0, 8);
    await page.goto(base);
    await text("What's for dinner?");
    await layout("welcome");
    await click("View recipe");
    await sheet("More servings");
    assert.equal(await dialog.locator("output").textContent(), "3");
    await layout("recipe");
    await sheet("Close");
    await click("Sign in");
    await sheet("Create account");
    await field("Username").fill(username);
    await field(/^Password/).fill(password);
    await sheet("Create account");
    await text("Choose diets");
    const cookies = await context.cookies();
    assert(
      cookies.some(
        (c) =>
          c.name === "mychef_session" && c.httpOnly && c.sameSite === "Lax",
      ),
    );
    const session = await api("/session"),
      prefix = "/users/" + session.user_id;
    const kitchen = () => api(prefix + "/kitchen");
    await sheet("Vegan");
    await sheet("Gluten-free");
    await sheet("+ Soy");
    await layout("preferences");
    await sheet("Save preferences");
    await closed();
    await nav("Recipes");
    assert.equal(
      await page.getByText("Banana oatmeal", { exact: true }).count(),
      0,
    );
    await click("Build a bowl");
    await field(/^Protein/).selectOption("chickpeas");
    await field(/^Sauce/).selectOption("lemon");
    await sheet("Find combinations");
    await button("Save bowl", dialog).first().waitFor();
    await layout("studio");
    await button("Save bowl", dialog).first().click();
    await closed();
    await click("My creations");
    assert.equal(await page.locator(".food-card").count(), 1);
    await nav("Pantry");
    await click("Add ingredient");
    await field("Ingredient").fill("rice");
    await field("Quantity").fill("2");
    await field(/^Unit/).selectOption("cup");
    await sheet("Add item");
    await closed();
    await click(/^Rice\s*2 cup/);
    await field(/^Amount remaining/).fill("1");
    await sheet("Save amount");
    await closed();
    assert.equal((await kitchen()).pantry[0].quantity, 1);
    await nav("Planner");
    await click("Plan dinners");
    await sheet("More people");
    await sheet("Fewer dinners");
    await field(/^Cook extra/).check();
    await field(/^Grocery target/).fill("25");
    await sheet("Mexican");
    await sheet(/^Dietary settings/);
    await sheet("Save preferences");
    await text("Plan 4 dinners", dialog);
    assert.equal(await field(/^Grocery target/).inputValue(), "25");
    await layout("new-plan");
    await sheet("Plan 4 dinners");
    await closed();
    const rows = page.locator(".plan-row");
    await rows.first().waitFor();
    assert.equal(await rows.count(), 4);
    const initial = (await kitchen()).plan;
    assert.equal(initial.entries[0].servings, 6);
    assert.equal(initial.entries[1].kind, "leftover");
    assert.equal(initial.overview.reheats, 2);
    await text("Average dinner per person");
    await page.locator("summary").filter({ hasText: "By dinner" }).click();
    assert.equal(await page.locator(".nightly > div").count(), 4);
    assert.equal(initial.entries[0].recipe_id, initial.entries[1].recipe_id);
    await click("Manage");
    await sheet("Fewer people");
    await sheet("Update portions");
    await closed();
    await click(/^Keep /, rows.first());
    await button(/^Unlock /, rows.first()).waitFor();
    assert(await button(/^Swap /, rows.first()).isDisabled());
    const replanned = page.waitForResponse(
      (r) => r.url().includes("/kitchen?") && r.ok(),
    );
    await click("Replan unlocked meals");
    await replanned;
    assert.equal(
      (await kitchen()).plan.entries[0].recipe_id,
      initial.entries[0].recipe_id,
    );
    await click(/^Unlock /, rows.first());
    await button(/^Keep /, rows.first()).waitFor();
    const target = "Black bean rice bowls";
    if ((await kitchen()).plan.entries[0].recipe_id !== "d1") {
      await click(/^Swap /, rows.first());
      await sheet("Choose " + target);
      await closed();
    }
    await layout("planner");
    const plan = (await kitchen()).plan;
    assert.equal(plan.entries[0].servings, 4);
    assert.equal(plan.entries[1].recipe_id, "d1");
    await nav("Shopping");
    await click("Add extra");
    await field("Ingredient").fill("apple");
    await field("Quantity").fill("2");
    await sheet("Add item");
    await closed();
    await page.getByRole("checkbox", { name: /^Apple/ }).check();
    await page.waitForFunction(() =>
      document.querySelector(".shopping-row input:checked:not(:disabled)"),
    );
    await click("Price book");
    await field("Store name").fill("Corner Market");
    await field("Ingredient").fill("rice");
    await field(/^Unit/).selectOption("cup");
    await field("Quantity").fill("4");
    await field("Package price ($)").fill("3.50");
    await sheet("Save observation");
    await text("Store observation saved.");
    await sheet("Close");
    await click("Use Corner Market prices");
    await text("Using these prices");
    const priced = await kitchen();
    assert.equal(priced.plan.store, "Corner Market");
    assert.deepEqual(priced.plan.recipe_ids, plan.recipe_ids);
    assert.equal(priced.plan.checked.length, 1);
    assert(
      priced.list.shopping_list_items.some(
        (i) => i.name === "rice" && i.packages,
      ),
    );
    await layout("shopping");
    await click("Use example prices");
    await button("Use Corner Market prices").waitFor();
    assert.equal((await kitchen()).plan.store, null);
    await click("Review purchases");
    await field("Bought apple").fill("3");
    await field(/^Receipt total/).fill("6.40");
    await sheet("Add to pantry");
    await closed();
    const updated = await kitchen();
    assert.equal(updated.pantry.find((i) => i.name === "apple").quantity, 3);
    assert.equal(updated.prices[0].cents, 350);
    assert.equal(updated.list.spending.spent_cents, 640);
    await page
      .locator("summary")
      .filter({ hasText: "Purchase history" })
      .click();
    await click("Edit total $6.40");
    await field(/^Receipt total/, page).fill("5.49");
    await click("Save total");
    await button("Edit total $5.49").waitFor();
    assert.equal((await kitchen()).list.spending.spent_cents, 549);
    await layout("purchase");
    await nav("Planner");
    await click("Cook", rows.first());
    await text("Cooking companion");
    await layout("cooking");
    await field("Cooking command").fill("How much rice do I need?");
    await sheet("Ask cooking companion");
    await text(/2 cups rice for this batch/);
    await field("Timer minutes").fill("4");
    await sheet("Start");
    await button("Clear timer", dialog).waitFor();
    await sheet("Next step");
    await text(/^Step 2 of/i, dialog);
    await sheet("Pause timer");
    await button("Resume timer", dialog).waitFor();
    await page.reload();
    await click("Resume", rows.first());
    await text(/^Step 2 of/i, dialog);
    await sheet("+1 min");
    await text(/Timer paused with [45] minutes/, dialog);
    await sheet("Resume timer");
    await button("Pause timer", dialog).waitFor();
    await sheet("Clear timer");
    await button("Start", dialog).waitFor();
    const advance = async () => {
      for (let n = 0; n < 14; n++) {
        if (await button("Finish cooking", dialog).count()) {
          await sheet("Finish cooking");
          return;
        }
        const changed = page.waitForResponse(
          (r) =>
            r.url().includes("/cooking/") && r.request().method() === "PATCH",
        );
        await sheet("Next step");
        await changed;
        await page.locator("dialog .step-box button.primary:enabled").waitFor();
      }
      assert.fail("Final cooking step was unreachable");
    };
    await advance();
    await field("Actual minutes").fill("23");
    await field("Private notes").fill("Reserve extra salsa.");
    await layout("finish-review");
    await sheet("Record dinner");
    await text("Saved to your journal");
    assert.equal((await kitchen()).history.length, 1);
    await sheet("Undo dinner");
    await sheet("Confirm undo");
    await closed();
    assert.equal(
      (await kitchen()).pantry.find((i) => i.name === "rice").quantity,
      1,
    );
    await click("Cook", rows.first());
    await text("Cooking companion");
    await advance();
    await field("Actual minutes").fill("46");
    await dialog
      .getByRole("combobox", { name: "Portions" })
      .selectOption("too_small");
    await field("Private notes").fill("I added more salsa.");
    await sheet("Record dinner");
    await sheet("Photo & journal");
    await dialog
      .locator("input[type=file]")
      .setInputFiles("frontend/public/food/d1.webp");
    await text("Saved your private photo.");
    await dialog
      .locator("summary")
      .filter({ hasText: "Make a dinner card" })
      .click();
    const includePhoto = field("Use my meal photo");
    assert.equal(await includePhoto.isChecked(), false);
    assert.equal(await field("Tip for a friend (optional)").inputValue(), "");
    await includePhoto.check();
    await field("Tip for a friend (optional)").fill(
      "Fresh lime makes a difference.",
    );
    await sheet("Preview card");
    await dialog.getByRole("link", { name: "Download card" }).waitFor();
    await includePhoto.uncheck();
    assert.equal(
      await dialog.getByRole("link", { name: "Download card" }).count(),
      0,
    );
    await sheet("Close");
    await nav("Planner");
    await click("Cook fresh", rows.nth(1));
    await sheet("Choose " + target);
    await closed();
    const revised = (await kitchen()).plan;
    assert.equal(revised.entries[1].kind, "cook");
    assert.equal(revised.entries[1].recipe_id, "d1");
    assert.equal(revised.entries[0].servings, 4);
    assert.equal(revised.entries[3].kind, "leftover");
    assert.equal(
      revised.completions[revised.entries[0].id].feedback.notes,
      "I added more salsa.",
    );
    await nav("Journal");
    await text("I added more salsa.");
    await layout("journal");
    await click("Cook again");
    await sheet("Start a new plan");
    await sheet("Plan dinner");
    await closed();
    assert.equal((await kitchen()).plans.length, 2);
    await text(/You logged 46 min last time. You wanted larger portions./);
    await nav("Pantry");
    await click("Add several");
    await field("Ingredients on hand").fill(
      "1 1/2 cups rice, 8 tbsp rice\n2 cups spinach",
    );
    await sheet("Review amounts");
    await field("Use spinach first").check();
    await layout("stock");
    await sheet("Add to pantry");
    await closed();
    assert(
      (await kitchen()).pantry.some((i) => i.name === "spinach" && i.use_first),
    );
    await nav("Planner");
    await click("Kitchen settings");
    await sheet("Sign out");
    await text("What's for dinner?");
    assert(!(await page.locator("body").innerText()).includes(username));
    await click("Sign in");
    await field("Username").fill(username);
    await field("Password").fill(password);
    await sheet("Sign in");
    await closed();
    await text("Your kitchen");
    await nav("Journal");
    await text("I added more salsa.");
    await context.close();
    console.log("Kitchen journey passed at " + viewport.width + "px.");
  }
});
