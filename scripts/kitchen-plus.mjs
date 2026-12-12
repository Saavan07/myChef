import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import sharp from "sharp";
const require = createRequire(import.meta.url);
const { getPool } = require("../backend/db");
const base = process.env.MYCHEF_SMOKE_BASE_URL || "http://127.0.0.1:4000";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
assert.equal(process.env.DB_NAME, "mychef_local");
assert(["localhost", "127.0.0.1"].includes(process.env.DB_HOST));
const db = getPool(),
  accounts = [];
let count = 0;
const nano = randomUUID().slice(0, 8),
  password = "example-disposable-password";
function client() {
  let cookie = "";
  return async function request(
    path,
    method = "GET",
    body,
    status = 200,
    media = "application/json",
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        Cookie: cookie,
        "Content-Type": media,
        "X-MyChef-Request": "1",
      },
      body:
        body === undefined
          ? undefined
          : Buffer.isBuffer(body)
            ? body
            : JSON.stringify(body),
    });
    const latest = response.headers.getSetCookie().at(-1);
    if (latest) cookie = latest.split(";")[0];
    const type = response.headers.get("Content-Type") || "";
    const data = type.includes("json")
      ? await response.json()
      : Buffer.from(await response.arrayBuffer());
    assert.equal(
      response.status,
      status,
      method + " " + path + " " + JSON.stringify(data).slice(0, 300),
    );
    count++;
    return data;
  };
}
const a = client(),
  b = client(),
  c = client(),
  temp = client();
const date = "2026-12-14",
  identity = (label) => ({ username: "check-" + nano + "-" + label, password });
const planOptions = {
  start_date: date,
  servings: 2,
  days: 3,
  leftovers: true,
  max_minutes: 35,
  recipe_id: "d1",
};
try {
  const catalog = await a("/catalog");
  assert(catalog.recipes.some((r) => r.nutrition?.protein && r.id === "n01"));
  for (const [i, request] of [a, b, c].entries()) {
    const { user_id } = await request("/register", "POST", identity(i), 201);
    accounts.push(user_id);
  }
  const guest = await temp("/guest", "POST", { start_date: date }, 201);
  accounts.push(guest.user_id);
  const [A, B, C, G] = accounts.map((id) => "/users/" + id);
  const guestState = await temp(G + "/kitchen");
  assert(guestState.guest && guestState.plan.entries.length === 5);
  assert.equal(guestState.assistant, false);
  const group = {
    text: "2 cups rice, 2 cups spinach, 4 eggs, 8 tbsp rice",
    pantry_revision: guestState.pantry_revision,
  };
  await b(G + "/pantry/preview", "POST", group, 403);
  await temp(
    G + "/pantry/preview",
    "POST",
    { ...group, text: "4 eggs, 1 kg spinach" },
    400,
  );
  const previewStock = await temp(G + "/pantry/preview", "POST", group);
  assert.equal(previewStock.rows[0].after, 3.5);
  const addStock = {
    ...group,
    preview_id: previewStock.preview_id,
    use_first: ["spinach|volume"],
  };
  await temp(
    G + "/pantry/stock",
    "POST",
    { ...addStock, text: "2 cups rice" },
    409,
  );
  await temp(G + "/pantry/stock", "POST", addStock);
  await temp(G + "/pantry/stock", "POST", addStock, 409);
  const afterStock = await temp(G + "/kitchen");
  assert(afterStock.pantry.find((i) => i.name === "spinach").use_first);
  assert.deepEqual(afterStock.recipes.find((r) => r.id === "d1").priority, [
    "spinach",
  ]);
  assert.equal(afterStock.pantry.find((i) => i.name === "rice").quantity, 3.5);
  await temp(G + "/circle", "GET", undefined, 403);
  await temp(G + "/studio/compose", "POST", {}, 403);
  await temp(G + "/claim", "POST", identity(0), 409);
  await temp(G + "/claim", "POST", identity("guest"));
  assert(!(await temp(G + "/kitchen")).guest);
  assert.equal((await temp(G + "/kitchen")).plan.id, guestState.plan.id);
  for (const suffix of ["/history", "/kitchen", "/circle", "/export"]) {
    await b(A + suffix, "GET", undefined, 403);
    await client()(A + suffix, "GET", undefined, 401);
  }
  const price = await a(A + "/price-book", "POST", {
    name: "rice",
    store: "Market",
    quantity: 3,
    unit: "cup",
    cents: 500,
    stock: "available",
  });
  let plan = await a(A + "/meal-plan/generate", "POST", {
    ...planOptions,
    store: "Market",
    budget_cents: 1100,
    goal: "pantry",
  });
  const P = A + "/meal-plans/" + plan.id;
  let kitchen = await a(A + "/kitchen");
  assert.equal(kitchen.history.length, 0);
  assert.equal(kitchen.list.estimate.recorded, 1);
  assert.equal(
    kitchen.list.shopping_list_items.find((i) => i.name === "rice").source,
    "recorded",
  );
  assert.equal(kitchen.list.comparisons[0].store, "Market");
  const request = {
    message: "Swap Monday for something quicker using spinach",
    local_date: date,
    plan_id: plan.id,
  };
  const response = await a(A + "/companion", "POST", request);
  assert.equal(response.action, "swap");
  assert.equal((await a(A + "/kitchen")).plan.version, 1);
  const suggestions = await a(A + "/studio/suggest", "POST", {
    goal: "quick",
    components: { protein: "tofu" },
  });
  const custom = suggestions[0];
  assert.equal(custom.components.protein, "tofu");
  const recipe = (
    await a(A + "/studio/preview", "POST", { components: custom.components })
  ).id;
  await a(A + "/studio/save", "POST", {
    recipe_id: recipe,
    plan_id: plan.id,
    entry_id: plan.entries[0].id,
    version: 1,
  });
  plan = (await a(A + "/kitchen")).plan;
  assert.equal(plan.entries[1].recipe_id, recipe);
  assert.equal(
    (await a(P + "/shopping-list")).shopping_list_items.find(
      (i) => i.name === "tofu",
    ).quantity >= 24,
    true,
  );
  assert(!(await b(B + "/kitchen")).recipes.some((r) => r.id === recipe));
  const AC = A + "/circle",
    BC = B + "/circle",
    CC = C + "/circle";
  const share = {
    username: identity(1).username,
    kind: "recipe",
    recipe_id: recipe,
    message: "Try this one",
  };
  await a(AC + "/shares", "POST", share, 404);
  await a(AC + "/people", "POST", {
    username: identity(1).username,
    action: "invite",
  });
  await a(
    AC + "/people",
    "POST",
    { username: identity(1).username, action: "accept" },
    404,
  );
  await b(BC + "/people", "POST", {
    username: identity(0).username,
    action: "accept",
  });
  const recipeShare = await a(AC + "/shares", "POST", share, 201);
  const planShare = await a(
    AC + "/shares",
    "POST",
    { ...share, kind: "plan", plan_id: plan.id, version: plan.version },
    201,
  );
  const shopping = await a(
    AC + "/shares",
    "POST",
    { ...share, kind: "shopping", plan_id: plan.id, version: plan.version },
    201,
  );
  const linked = BC + "/shares/" + shopping.id + "/list";
  assert.equal((await b(BC)).items.length, 3);
  await c(CC + "/shares/" + shopping.id + "/list", "GET", undefined, 404);
  await c(CC + "/shares/" + recipeShare.id + "/save", "POST", {}, 404);
  await b(
    BC + "/shares/" + recipeShare.id + "/replies",
    "POST",
    { message: "Making it tonight!" },
    201,
  );
  assert.equal(
    (await a(AC)).items.find((x) => x.id === recipeShare.id).replies[0].body,
    "Making it tonight!",
  );
  const sharedList = await b(linked);
  assert(!JSON.stringify(sharedList).includes("pantry"));
  const check = {
    version: sharedList.version,
    key: sharedList.items[0].key,
    checked: true,
  };
  await b(linked, "PATCH", { ...check, version: 0 }, 409);
  await b(linked, "PATCH", check);
  assert(
    (await a(P + "/shopping-list")).shopping_list_items.some(
      (i) => i.key === check.key && i.checked,
    ),
  );
  assert.equal((await a(A + "/pantry")).pantry.length, 0);
  const soy = { dietary_preferences: [], dietary_restrictions: ["soy"] };
  const clear = { ...soy, dietary_restrictions: [] };
  await b(B + "/preferences", "POST", soy);
  await b(BC + "/shares/" + recipeShare.id + "/save", "POST", {}, 422);
  await b(
    BC + "/shares/" + planShare.id + "/save",
    "POST",
    { start_date: date },
    422,
  );
  await b(B + "/preferences", "POST", clear);
  await b(BC + "/shares/" + recipeShare.id + "/save", "POST", {});
  await b(BC + "/shares/" + planShare.id + "/save", "POST", {
    start_date: date,
    servings: 3,
  });
  const saved = await b(B + "/kitchen");
  assert.equal(saved.plan.entries[0].servings, 6);
  assert.equal(saved.plan.entries[1].recipe_id, recipe);
  assert(saved.favorites.includes(recipe));
  assert.deepEqual(saved.plan.checked, []);
  const eventId = plan.entries[0].id;
  const cookPath = P + "/cooking/" + eventId,
    cook = await a(cookPath);
  const used_ingredients = cook.usage.map(({ key, quantity }) => ({
    key,
    quantity,
  }));
  await a(cookPath + "/finish", "POST", {
    version: cook.version,
    pantry_revision: cook.pantry_revision,
    used_ingredients,
    feedback: {
      actual_minutes: 23,
      notes: "PRIVATE-NOTE",
      portions: "about_right",
    },
  });
  const H = A + "/history/" + eventId;
  const image = await sharp({
    create: { width: 80, height: 60, channels: 3, background: "skyblue" },
  })
    .png()
    .toBuffer();
  await a(H + "/photo", "PUT", Buffer.from("bad"), 400, "image/png");
  await a(H + "/photo", "PUT", image, 200, "image/png");
  await b(H + "/photo", "GET", undefined, 403);
  const photoShare = await a(
    AC + "/shares",
    "POST",
    { ...share, kind: "photo", entry_id: eventId, photo: true },
    201,
  );
  const photoURL = "/shares/" + photoShare.id + "/photo";
  assert(!JSON.stringify(await b(BC)).includes("PRIVATE-NOTE"));
  assert.equal((await sharp(await b(BC + photoURL)).metadata()).format, "jpeg");
  await c(CC + photoURL, "GET", undefined, 404);
  await a(H + "/photo", "PUT", image, 200, "image/png");
  await b(BC + photoURL, "GET", undefined, 404);
  await a(P, "DELETE", { version: 1 }, 409);
  await a(P, "DELETE");
  await b(linked, "GET", undefined, 404);
  const history = await a(A + "/history");
  assert.equal(history[0].feedback.notes, "PRIVATE-NOTE");
  assert.equal(history[0].plan_id, null);
  assert(history[0].photo);
  await a(H + "/photo", "GET");
  const next = await a(A + "/meal-plan/generate", "POST", planOptions);
  const repeat = {
    local_date: date,
    plan_id: next.id,
    entry_id: next.entries[0].id,
    version: 1,
  };
  await a(A + "/preferences", "POST", soy);
  await a(H + "/again", "POST", repeat, 422);
  await a(A + "/preferences", "POST", clear);
  const again = await a(H + "/again", "POST", repeat);
  assert.equal(again.entries[1].recipe_id, recipe);
  assert(
    (await a(A + "/kitchen")).list.shopping_list_items.some(
      (i) => i.name === "tofu",
    ),
  );
  await a(H + "/again", "POST", repeat, 409);
  await a(H, "DELETE");
  await a(H + "/photo", "GET", undefined, 404);
  await a(A + "/price-book/" + price.id, "DELETE");
  await b(BC + "/people", "POST", {
    action: "report",
    username: identity(0).username,
    reason: "Integration check",
  });
  await a(AC + "/shares", "POST", share, 404);
  assert.deepEqual((await a(AC)).items, []);
  await a(
    AC + "/people",
    "POST",
    { action: "invite", username: identity(1).username },
    404,
  );
  const exported = await a(A + "/export");
  assert(!("password" in exported) && !("token" in exported));
  const requestWeek = {
    message: "Plan 5 vegan dinners for 2 under $35 with leftovers",
    local_date: date,
  };
  const help = C + "/companion",
    apply = help + "/apply";
  const preview = await c(help, "POST", requestWeek);
  assert.equal(preview.action, "draft");
  assert.equal((await c(C + "/meal-plans")).length, 0);
  const fields = {
    ...requestWeek,
    operation_id: randomUUID(),
    proposal_id: preview.proposal_id,
  };
  await b(apply, "POST", fields, 403);
  await c(apply, "POST", { ...fields, message: "Plan one dinner" }, 409);
  const responses = await Promise.all([
    c(apply, "POST", fields),
    c(apply, "POST", fields),
  ]);
  assert.equal(responses.filter((r) => r.replayed).length, 1);
  assert.equal(responses[0].plan_id, responses[1].plan_id);
  const copied = await c(C + "/kitchen");
  assert.equal(copied.plans.length, 1);
  assert.deepEqual(
    copied.plan.recipe_ids,
    preview.draft.dates.map((e) => e.recipe_id),
  );
  assert.equal(copied.list.estimate.cents, preview.draft.quote.total_cents);
  assert.deepEqual(copied.dietary_preferences, []);
  assert.deepEqual(copied.plan.filters.dietary_preferences, ["vegan"]);
  const plan_id = copied.plan.id;
  const swapRequest = {
    message: "Swap Monday for something with spinach",
    plan_id,
    local_date: date,
  };
  const swap = await c(help, "POST", swapRequest);
  assert.equal(swap.action, "swap");
  const pick = swap.recipes[0];
  const confirmSwap = {
    ...swapRequest,
    proposal_id: swap.proposal_id,
    operation_id: randomUUID(),
    recipe_id: pick.id,
  };
  await c(apply, "POST", { ...confirmSwap, recipe_id: "r2" }, 422);
  await c(apply, "POST", confirmSwap);
  const swapped = await c(C + "/kitchen");
  assert.equal(swapped.plan.entries[0].recipe_id, pick.id);
  assert.equal(swapped.plan.entries[1].recipe_id, pick.id);
  assert.equal(swapped.list.estimate.cents, pick.changes.total_cents);
  assert.equal(
    (
      await c(help, "POST", {
        plan_id,
        message: "Add two eggs",
        local_date: date,
      })
    ).action,
    "answer",
  );
  const addRice = {
    plan_id,
    message: "Add 2 cups of rice to my list",
    local_date: date,
  };
  const add = await c(help, "POST", addRice);
  assert.equal(add.action, "extra");
  const submitRice = {
    ...addRice,
    operation_id: randomUUID(),
    proposal_id: add.proposal_id,
  };
  await c(C + "/pantry", "POST", { name: "rice", quantity: 1, unit: "cup" });
  await c(apply, "POST", submitRice, 409);
  submitRice.proposal_id = (await c(help, "POST", addRice)).proposal_id;
  await c(apply, "POST", submitRice);
  assert((await c(apply, "POST", submitRice)).replayed);
  assert.equal((await c(C + "/kitchen")).manual.length, 1);
  assert.equal((await c(C + "/export")).kitchen.helper_receipts, undefined);
  {
    // Test a new recipe that exists only in this preview, including a replay and
    // the method after round-tripping the saved selection through MySQL.
    const custom = {
      plan_id,
      local_date: date,
      message: "Swap Monday for a bowl with spinach and black beans",
    };
    const offered = await c(help, "POST", custom);
    assert.equal(offered.action, "swap");
    const customIdea = offered.recipes[0];
    assert.match(customIdea.id, /^bowl\.greens\.beans\./);
    const choose = {
      ...custom,
      operation_id: randomUUID(),
      proposal_id: offered.proposal_id,
      recipe_id: customIdea.id,
    };
    await c(
      apply,
      "POST",
      { ...choose, recipe_id: "bowl.rice.chicken.corn.lemon" },
      422,
    );
    await c(apply, "POST", choose);
    assert((await c(apply, "POST", choose)).replayed);
    const savedBowl = await c(C + "/kitchen");
    assert.equal(savedBowl.list.estimate.cents, customIdea.changes.total_cents);
    assert.equal(savedBowl.plan.entries[1].recipe_id, customIdea.id);
    assert.deepEqual(
      savedBowl.recipes.find((r) => r.id === customIdea.id).steps,
      customIdea.dish.steps,
    );
    const adjust = {
      ...custom,
      message: "Use chickpeas instead of black beans on Monday",
    };
    const replacement = await c(help, "POST", adjust);
    assert.equal(replacement.action, "swap");
    assert.equal(replacement.recipes[0].dish.components.protein, "chickpeas");
    await c(apply, "POST", {
      ...adjust,
      recipe_id: replacement.recipes[0].id,
      operation_id: randomUUID(),
      proposal_id: replacement.proposal_id,
    });
    const adjusted = await c(C + "/kitchen");
    assert.equal(adjusted.plan.entries[0].recipe_id, replacement.recipes[0].id);
    assert.equal(
      adjusted.list.estimate.cents,
      replacement.recipes[0].changes.total_cents,
    );
  }
  const readCard = C + "/cards/preview",
    saveCard = C + "/cards/save";
  const card = {
    code: "MC1/W/3/2/30/1/d1,n02",
    start_date: date,
    local_date: date,
    operation_id: randomUUID(),
    servings: 1,
  };
  await c(C + "/preferences", "POST", {
    dietary_preferences: ["vegan"],
    dietary_restrictions: ["black beans"],
  });
  await a(readCard, "POST", card, 403);
  await c(
    readCard,
    "POST",
    { ...card, code: "MC1/W/3/2/30/1/unknown,n02" },
    400,
  );
  const denied = await c(readCard, "POST", card);
  assert.equal(denied.allowed, false);
  await c(saveCard, "POST", { ...card, preview_id: denied.preview_id }, 422);
  const adapted = await c(readCard, "POST", { ...card, adapt: true });
  assert.equal(adapted.rows[0].dish.id, "d1.pinto-beans");
  const importing = { ...card, adapt: true, preview_id: adapted.preview_id };
  await c(saveCard, "POST", { ...importing, servings: 4 }, 409);
  const imported = await c(saveCard, "POST", importing);
  assert((await c(saveCard, "POST", importing)).replayed);
  const shown = await c(C + "/kitchen?plan=" + imported.plan_id);
  assert.equal(shown.plans.length, 2);
  assert.equal(shown.list.estimate.cents, adapted.total_cents);
  assert.deepEqual(shown.plan.recipe_ids, [
    "d1.pinto-beans",
    "d1.pinto-beans",
    "n02",
  ]);
  const bowlCode = "MC1/R/bowl.rice.tofu.broccoli.lemon";
  const importBowl = await c(readCard, "POST", { code: bowlCode });
  await c(saveCard, "POST", {
    code: bowlCode,
    preview_id: importBowl.preview_id,
    operation_id: randomUUID(),
  });
  assert(
    (await c(C + "/kitchen")).favorites.includes(
      "bowl.rice.tofu.broccoli.lemon",
    ),
  );
  assert.equal((await c(C + "/export")).kitchen.imports, undefined);
  const { code } = await c(C + "/recovery-code", "POST", { password });
  await c("/recover", "POST", {
    ...identity(2),
    password: password + "-new",
    code,
  });
  await c("/session", "GET", undefined, 401);
  await c("/recover", "POST", { ...identity(2), code }, 403);
  await c("/login", "POST", { ...identity(2), password: password + "-new" });
  await c(C + "/password", "POST", {
    password: password + "-new",
    new_password: password,
  });
  await c(C, "DELETE", { password, confirm: "no" }, 400);
  await c(C, "DELETE", { password, confirm: "DELETE" });
  await c("/session", "GET", undefined, 401);
  await a(A, "DELETE", { password, confirm: "DELETE" });
  const [[deletions]] = await db.execute(
    "SELECT COUNT(*) AS remaining FROM meal_photos WHERE user_id=?",
    [accounts[0]],
  );
  assert.equal(deletions.remaining, 0);
  console.log(
    "PASS:",
    count,
    "requests for guest conversion, recipes, pricing, social access, live shopping, photos, journal, recovery and account removal.",
  );
} finally {
  for (const id of accounts)
    await db.execute("DELETE FROM users WHERE id=?", [id]);
  await db.end();
}
