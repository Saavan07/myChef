const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const d = require("../backend/meal-domain");
const { seedRecipes } = require("../backend/seedRecipes");
const s = require("../backend/recipe-studio");
const m = require("../backend/market");
const j = require("../backend/journal");
const { local } = require("../backend/companion");
const { photo } = require("../backend/kitchen-routes");
const all = s.withKitchen(seedRecipes);
const user = (extra = {}) => ({
  dietary_preferences: [],
  dietary_restrictions: [],
  pantry: [],
  favorites: [],
  shopping_list_items: [],
  meal_plans: [],
  kitchen: { recipes: [], prices: [] },
  ...extra,
});
const options = {
  days: 5,
  servings: 2,
  leftovers: true,
  max_minutes: 35,
  start_date: "2026-12-14",
};
const dish = (id) => all.find((r) => r.id === id);
test("each dish has artwork, measured costs and USDA nutrients", () => {
  assert.equal(all.length, 32);
  assert.equal(all.filter((r) => r.meal_type === "dinner").length, 27);
  for (const recipe of all) {
    assert(
      fs.existsSync(
        path.join(__dirname, "../frontend/public/food", recipe.image + ".webp"),
      ),
    );
    assert(recipe.nutrition.kcal > 0 && recipe.nutrition.protein >= 0);
    for (const i of recipe.ingredients) assert(m.food(i.name).fdc_id);
    assert(m.evaluate(recipe, user()).cost_cents > 0);
  }
  assert.equal(m.nutrition(dish("n01")).protein, 38);
  assert.equal(
    m.nutrition({
      ...dish("n01"),
      ingredients: [{ name: "unknown", unit: "cup", quantity: 1 }],
    }),
    null,
  );
});
test("family exclusions, named allergens and unknown restrictions fail closed", () => {
  for (const [name, id] of [
    ["peanuts", "n06"],
    ["milk", "n11"],
    ["tree nuts", "r1"],
    ["wheat", "n12"],
    ["shellfish", "n04"],
    ["fish", "n01"],
    ["dairy", "n08"],
    ["sesame", "n12"],
    ["chicken", "r2"],
    ["corn", "n03"],
    ["tomato", "d2"],
    ["cheese", "n11"],
    ["chickpeas", "r9"],
  ]) {
    const r = dish(id);
    assert.equal(
      d.eligible(
        { ...r, meal_type: "dinner" },
        user({ dietary_restrictions: [name] }),
      ),
      name === "tree nuts",
      name,
    );
  }
  assert.throws(
    () => m.generate(options, user({ dietary_restrictions: ["fake"] }), all),
    /Unrecognized/,
  );
});
test("all 256 recipe combinations have stable IDs, measured ingredients, matching instructions and diet tags", () => {
  const seen = new Set();
  for (const base of s.options.base)
    for (const protein of s.options.protein)
      for (const vegetable of s.options.vegetable)
        for (const sauce of s.options.sauce) {
          const r = s.bowl({
            base: base.id,
            protein: protein.id,
            vegetable: vegetable.id,
            sauce: sauce.id,
          });
          assert.deepEqual(s.resolve(r.id), r);
          assert(r.nutrition.protein > 0);
          const instructions = r.steps
            .map((x) => x.instruction)
            .join(" ")
            .toLowerCase();
          for (const i of r.ingredients) {
            assert(
              instructions.includes(i.name) ||
                instructions.includes(i.name.replace("breast", "").trim()),
              i.name,
            );
            assert(d.ingredient(i));
            assert(!d.eligible(r, user({ dietary_restrictions: [i.name] })));
          }
          assert.equal(
            r.dietary_tags.includes("vegan"),
            protein.id !== "chicken",
          );
          assert.equal(
            r.dietary_tags.includes("gluten-free"),
            base.id !== "pasta" && sauce.id !== "sesame",
          );
          if (protein.id === "chicken") assert.match(instructions, /165 F/i);
          seen.add(r.id);
        }
  assert.equal(seen.size, 256);
  assert.throws(
    () => s.resolve("bowl.constructor.tofu.broccoli.peanut"),
    /Choose/,
  );
  assert.throws(
    () => s.resolve("bowl.rice.tofu.broccoli.peanut.anything"),
    /not found/,
  );
});
test("substitution changes propagate to shopping and instructions without rewriting the source", () => {
  const variants = s.variants(all);
  assert.equal(variants.length, 14);
  for (const r of variants) {
    const { from, to, original } = r.substitution;
    const source = dish(original);
    assert(source.ingredients.some((i) => i.name === from));
    assert(!r.ingredients.some((i) => i.name === from));
    assert(r.ingredients.some((i) => i.name === to));
    assert(r.nutrition.kcal > 0);
    const steps = r.steps
      .map((x) => x.instruction)
      .join(" ")
      .toLowerCase();
    assert(steps.includes(to) && !steps.includes(from), r.name);
    assert(!d.eligible(r, user({ dietary_restrictions: [to] })));
    const plan = m.generate(
      { ...options, days: 1, recipe_id: r.id, max_minutes: 60 },
      user(),
      [...all, r],
    );
    const list = d.shoppingList(plan, [...all, r], [], []).shopping_list_items;
    assert(
      list.some((i) => i.name === to) && !list.some((i) => i.name === from),
    );
  }
});
test("price book converts within dimensions, separates cost per use from whole packages and marks gaps", () => {
  const item = { name: "rice", quantity: 2, unit: "cup" };
  const prices = [
    m.observation({
      ...item,
      quantity: 24,
      unit: "tbsp",
      store: "Green",
      cents: 300,
      stock: "available",
    }),
  ];
  const a = m.quote([item], prices, "Green");
  assert.deepEqual(
    [a.cents, a.package_total, a.recorded, a.examples],
    [400, 600, 1, 0],
  );
  assert.equal(m.quote([{ ...item, unit: "g" }], prices, "Green").unpriced, 1);
  assert.equal(
    m.quote([{ ...item, name: "constructor" }], prices, "Green").unpriced,
    1,
  );
  assert.equal(m.quote([item], prices, "Orange").examples, 1);
  assert.equal(m.quote([item], prices, "Orange").package_total, null);
  assert.throws(() =>
    m.observation({ ...item, stock: "available", store: "shop", cents: 0 }),
  );
});
test("measured pantry ranking reserves shared stock, honors unavailable items and protects dietary integrity", () => {
  const u = user({ pantry: structuredClone(dish("r1").ingredients) });
  const p = m.generate(
    { ...options, goal: "pantry", leftovers: false },
    u,
    all,
  );
  assert.equal(p.entries[0].recipe_id, "r1");
  assert.equal(new Set(p.recipe_ids).size, 5);
  assert.deepEqual(u.pantry, dish("r1").ingredients);
  u.kitchen.prices = [
    m.observation({
      store: "Store",
      name: "pasta",
      unit: "oz",
      quantity: 16,
      stock: "unavailable",
    }),
  ];
  const plan = m.generate(
    { ...options, store: "Store", recipe_id: "r1", days: 1 },
    u,
    all,
  );
  assert.equal(plan.entries[0].recipe_id, "r1");
  u.pantry = [];
  assert.throws(
    () => m.generate({ ...options, store: "Store", recipe_id: "r1" }, u, all),
    { status: 422 },
  );
  const affordable = m.generate(
    { ...options, budget_cents: 1000, goal: "budget", cuisines: ["Mexican"] },
    u,
    all,
  );
  assert.equal(affordable.budget_cents, 1000);
  assert.equal(affordable.entries[0].servings, 4);
  assert.throws(() => m.generate({ ...options, recipe_ids: ["r2"] }, u, all), {
    status: 400,
  });
  assert.throws(
    () =>
      m.generate(
        { ...options, recipe_ids: ["r2", "d1", "n01"] },
        user({ dietary_preferences: ["vegan"] }),
        all,
      ),
    { status: 422 },
  );
  assert.throws(() =>
    m.generate({ ...options, start_date: "2099-12-31" }, u, all),
  );
});
test("studio suggestions respect component locks and dietary settings, even for model results", () => {
  const u = user({
    dietary_preferences: ["vegan", "gluten-free"],
    dietary_restrictions: ["soy", "peanut"],
  });
  const options = { max_minutes: 35, components: { base: "rice" } };
  const ideas = s.suggest(options, u, all);
  assert.equal(ideas.length, 3);
  assert(ideas.every((r) => r.components.base === "rice" && d.eligible(r, u)));
  assert.throws(
    () => s.suggest({ ...options, components: { protein: "tofu" } }, u, all),
    { status: 422 },
  );
  assert.throws(
    () =>
      s.preview(
        { components: { ...ideas[0].components, protein: "chicken" } },
        u,
        all,
      ),
    { status: 422 },
  );
});
test("only completed meals enter the journal and Cook again checks each target", () => {
  const u = user({ meal_history: ["r4", "n11"] });
  const plan = m.generate({ ...options, recipe_id: "d1" }, u, all);
  u.meal_plans = [plan];
  assert.deepEqual(j.active(u), []);
  const payload = {
    plan_id: plan.id,
    entry_id: plan.entries[0].id,
    version: 1,
    local_date: options.start_date,
  };
  assert.throws(
    () =>
      j.destination(
        u,
        { ...payload, local_date: "2026-12-15" },
        dish("n11"),
        all,
      ),
    { status: 422 },
  );
  assert.throws(
    () =>
      j.destination(
        u,
        { ...payload, entry_id: plan.entries[1].id },
        dish("n11"),
        all,
      ),
    /leftovers/,
  );
  plan.entries[0].locked = true;
  assert.throws(() => j.destination(u, payload, dish("n11"), all), /Unlock/);
  plan.entries[0].locked = false;
  u.dietary_restrictions = ["milk"];
  assert.throws(() => j.destination(u, payload, dish("n11"), all), {
    status: 422,
  });
  u.dietary_restrictions = [];
  plan.checked = ["old-key"];
  j.destination(u, payload, dish("n11"), all);
  assert.equal(plan.entries[1].recipe_id, "n11");
  assert.deepEqual(plan.checked, []);
  assert.throws(() => j.destination(u, payload, dish("r2"), all), {
    status: 409,
  });
});
test("local helper proposes changes without mutation, refuses ambiguous inputs and combines rules", () => {
  const u = user({ dietary_preferences: ["vegan"] });
  const plan = m.generate({ ...options, recipe_id: "d1" }, u, all);
  const before = structuredClone(plan);
  const ask = (message) =>
    local({ message, local_date: options.start_date }, u, plan, all);
  const proposal = ask("Swap Monday for something quicker using spinach");
  assert.equal(proposal.action, "swap");
  assert(proposal.recipes.length > 0);
  for (const x of proposal.recipes) {
    assert(d.eligible(dish(x.id), u, 24));
    assert(dish(x.id).ingredients.some((i) => i.name === "spinach"));
  }
  for (const request of [
    "Swap Monday with chicken",
    "Swap today and tomorrow",
    "Is this safe?",
    "Swap Tuesday",
    "Swap Monday without dragons",
    "swap dinner",
  ]) {
    assert.equal(ask(request).action, "answer", request);
  }
  assert.equal(ask("What groceries do I need?").action, "shopping");
  assert.deepEqual(before, plan);
});
test("photo pipeline normalizes, limits size and strips camera metadata", async () => {
  const sharp = require("sharp");
  const input = await sharp({
    create: { width: 1400, height: 800, channels: 3, background: "green" },
  })
    .withExif({ IFD0: { Artist: "Do not retain" } })
    .png()
    .toBuffer();
  const meta = await sharp(await photo(input)).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 1200);
  assert(!meta.exif);
  await assert.rejects(() => photo(Buffer.from("bad")), { status: 400 });
  await assert.rejects(
    () => photo(Buffer.from('<svg width="10" height="10"></svg>')),
    { status: 400 },
  );
});

test("discovery and friend imports check exclusions even outside the dinner planner", () => {
  const vegan = user({ dietary_preferences: ["vegan"] });
  assert.equal(m.explain(dish("r7"), vegan).matches_diet, false);
  assert.equal(m.explain(dish("r9"), vegan).matches_diet, true);
  assert.equal(d.eligible(dish("r9"), vegan), false);
  for (const [restriction, id] of [
    ["egg", "r3"],
    ["wheat", "r8"],
    ["cheese", "r3"],
    ["coconut", "n05"],
    ["beans", "n13"],
    ["sesame seeds", "r9"],
    ["lemon", "n01"],
  ]) {
    assert.equal(
      d.matchesDiet(dish(id), user({ dietary_restrictions: [restriction] })),
      false,
      restriction,
    );
  }
});
test("automatic plans include saved personal recipes and replan around kept batches and store stock", () => {
  const bowl = s.resolve("bowl.rice.beans.cucumber.salsa", all);
  const u = user({
    favorites: [bowl.id],
    kitchen: { recipes: [bowl.id], prices: [] },
  });
  const recipes = [...all, bowl];
  const p = m.generate(options, u, recipes);
  assert.equal(p.recipe_ids[0], bowl.id);
  p.entries[0].locked = true;
  p.store = "Corner";
  u.kitchen.prices.push(
    m.observation({
      name: "rice",
      unit: "cup",
      quantity: 1,
      stock: "unavailable",
      store: p.store,
    }),
  );
  assert.throws(() => m.replan(p, u, recipes), { status: 422 });
  d.addPantry(u.pantry, { name: "rice", quantity: 1.5, unit: "cup" });
  m.replan(p, u, recipes);
  assert.equal(p.entries[0].recipe_id, bowl.id);
  assert.equal(p.entries[1].recipe_id, bowl.id);
  assert.equal(p.entries[2].recipe_id, p.entries[3].recipe_id);
  for (const id of p.recipe_ids.slice(2))
    assert(!s.resolve(id, recipes).ingredients.some((x) => x.name === "rice"));
  u.dietary_restrictions = ["tomato"];
  assert.throws(() => m.replan(p, u, recipes), { status: 422 });
});
test("local requests can use conversational phrasing without losing restrictions", () => {
  const u = user({
    dietary_preferences: ["vegan", "gluten-free"],
    dietary_restrictions: ["soy"],
  });
  const p = m.generate({ ...options, recipe_id: "d1" }, u, all);
  const ask = (message) =>
    local({ message, local_date: options.start_date }, u, p, all);
  for (const prep of ["for", "with"]) {
    const ideas = ask(
      "Swap Monday " + prep + " something quicker using spinach",
    );
    assert.equal(ideas.action, "swap");
    assert(
      ideas.recipes.every(
        (x) =>
          d.eligible(dish(x.id), u, 24) &&
          dish(x.id).ingredients.some((i) => i.name === "spinach"),
      ),
    );
  }
  const exclusions = ask("Swap tonight without rice and no beans");
  assert.equal(exclusions.action, "swap");
  assert(
    exclusions.recipes.every((x) =>
      d.matchesDiet(dish(x.id), {
        ...u,
        dietary_restrictions: ["rice", "beans", "soy"],
      }),
    ),
  );
  assert.equal(ask("Swap tonight with chicken").action, "answer");
  assert.equal(
    ask("Swap tonight without rice and no unknown").action,
    "answer",
  );
});
test("AI composition offers only known components and records provider usage without real network access", async () => {
  const { compose } = require("../backend/assistant-provider");
  const selection = {
    base: "rice",
    protein: "chickpeas",
    sauce: "lemon",
    vegetable: "carrot",
    possible: true,
  };
  let observed;
  const result = await compose({ options: s.options }, "A lemon bowl", {
    apiKey: "test",
    onUsage: (v) => {
      observed = v;
    },
    fetchImpl: async (_url, init) => {
      const data = JSON.parse(init.body);
      assert.equal(data.store, false);
      assert.equal(data.text.format.strict, true);
      assert.deepEqual(
        data.text.format.schema.properties.protein.enum,
        s.options.protein.map((x) => x.id),
      );
      return {
        ok: true,
        json: async () => ({
          status: "completed",
          usage: { input_tokens: 90, output_tokens: 30 },
          output: [
            {
              type: "message",
              content: [
                { type: "output_text", text: JSON.stringify(selection) },
              ],
            },
          ],
        }),
      };
    },
  });
  assert.deepEqual(result, selection);
  assert.deepEqual(observed, { input_tokens: 90, output_tokens: 30 });
  assert.throws(
    () =>
      s.preview(
        { components: result },
        user({ dietary_restrictions: ["chickpeas"] }),
        all,
      ),
    { status: 422 },
  );
});

test("journal timing uses three recent cooks, excludes reheats and never leaks private notes", () => {
  const logged = (minutes, servings = 2, kind = "cook", portions = null) => ({
    recipe_id: "n01",
    servings,
    kind,
    feedback: { actual_minutes: minutes, portions, notes: "never copy this" },
  });
  const history = [
    logged(2, 2, "leftover"),
    logged(45, 2, "cook", "too_small"),
    logged(140),
    logged(41),
    logged(5),
  ];
  const result = m.experience("n01", history);
  assert.equal(result.minutes, 45);
  assert.equal(result.samples, 3);
  assert.equal(result.portions, "too_small");
  assert(!JSON.stringify(result).includes("never copy this"));
  assert.equal(m.experience("n01", history, 4), null);
  assert.equal(m.experience("n01", history.slice(0, 1)), null);
  assert.equal(m.experience("n01", [logged(18), logged(21)]).minutes, 20);
  assert.equal(
    m.experience("n01", [logged(null, 2, "cook", "about_right")]).minutes,
    null,
  );
  assert.equal(m.experience("n01", []), null);
  const core = require("../backend/kitchen-core");
  const kitchen = core.snapshot(user(), all, history);
  assert.deepEqual(
    kitchen.recipes.find((r) => r.id === "n01").experience,
    result,
  );
  assert(!JSON.stringify(core.catalog(all)).includes("experience"));
});

test("comparable slower batches inform ranking but keep original estimates, instructions and pinned meals", () => {
  const a = dish("n01"),
    b = { ...a, id: "z2" };
  const history = [
    {
      recipe_id: "n01",
      kind: "cook",
      servings: 2,
      feedback: { actual_minutes: 49 },
    },
  ];
  const pairs = (servings, goal, records = history) =>
    m.ranked([a, b], user(), {
      goal,
      history: records,
      servings,
      max_minutes: 35,
    });
  assert.equal(pairs(2, "quick")[0].recipe.id, "z2");
  assert.equal(pairs(2, "balanced")[0].recipe.id, "z2");
  assert.equal(pairs(4, "quick")[0].recipe.id, "n01");
  assert.equal(
    pairs(2, "quick", [])[0].rank,
    pairs(2, "quick", [{ ...history[0], feedback: { actual_minutes: 3 } }])[0]
      .rank,
  );
  assert.equal(
    m.generate(
      { ...options, days: 1, leftovers: false, recipe_id: "n01" },
      user(),
      all,
      history,
    ).entries[0].recipe_id,
    "n01",
  );
  assert.equal(a.prep_time_minutes, 30);
  assert.equal(pairs(2, "quick")[1].recipe.steps, a.steps);
});
test("the weekly overview counts each dinner once per person and skips reheats for cooking time", () => {
  const plan = {
    servings: 3,
    entries: [
      { kind: "cook", recipe_id: "d1", servings: 6 },
      { kind: "leftover", recipe_id: "d1", servings: 3 },
      { kind: "cook", recipe_id: "n01", servings: 3 },
    ],
  };
  const o = m.overview(plan, all);
  assert.equal(o.batches, 2);
  assert.equal(o.reheats, 1);
  assert.equal(o.cooking_minutes, 55);
  assert.equal(o.average.kcal, Math.round((561 * 2 + 659) / 3));
  assert.equal(o.average.protein, Math.round((21 * 2 + 38) / 3));
  assert(o.average.fiber > 0);
  plan.entries[2].recipe_id = "n05";
  assert.equal(m.overview(plan, all).average.fiber, null);
  assert(m.overview(plan, all).average.kcal > 0);
  plan.entries[2].recipe_id = "missing";
  assert.equal(m.overview(plan, all).average, null);
  assert.equal(m.overview(plan, all).cooking_minutes, null);
});
