const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const d = require("../backend/meal-domain");
const m = require("../backend/market");
const k = require("../backend/kitchen-core");
const { local } = require("../backend/local-helper");
const { confirm } = require("../backend/kitchen-requests");
const { seedRecipes } = require("../backend/seedRecipes");
const all = require("../backend/recipe-studio").withKitchen(seedRecipes);
const dish = (id) => all.find((r) => r.id === id);
const today = "2026-12-14";
const week = "Plan 5 vegan dinners for 2 under $35 with leftovers";
function setup(extra = {}) {
  const user = {
    id: "one",
    dietary_preferences: [],
    dietary_restrictions: [],
    pantry: [],
    favorites: [],
    shopping_list_items: [],
    meal_plans: [],
    kitchen: { recipes: [], prices: [] },
    ...extra,
  };
  function ask(message, plan = null) {
    const input = { message, local_date: today, plan_id: plan?.id };
    const preview = local(input, user, plan, all);
    const payload = {
      ...input,
      proposal_id: preview.proposal_id,
      operation_id: randomUUID(),
    };
    return {
      preview,
      payload,
      save: (options = {}) =>
        confirm({ ...payload, ...options }, user, all, [], local),
    };
  }
  return { user, ask };
}
test("the local helper previews a priced week, then preserves the exact meals, quantities and plan-only filters", () => {
  const { user, ask } = setup({
    dietary_restrictions: ["soy"],
    pantry: [{ name: "rice", unit: "cup", quantity: 1 }],
    shopping_list_items: [
      { name: "onion", unit: "count", quantity: 1, id: "onion" },
    ],
  });
  const before = structuredClone(user);
  const { preview, save } = ask(week + " without peanuts");
  assert.equal(preview.action, "draft");
  assert.deepEqual(before, user);
  const { draft } = preview;
  assert.equal(draft.days, 5);
  assert.equal(draft.servings, 2);
  assert.equal(draft.budget_cents, 3500);
  assert.equal(draft.recipe_ids.length, 3);
  assert.deepEqual(
    draft.dates.map((x) => x.kind),
    ["cook", "leftover", "cook", "leftover", "cook"],
  );
  const result = save();
  const p = user.meal_plans[0];
  assert.equal(p.id, result.plan_id);
  assert.deepEqual(
    p.recipe_ids,
    draft.dates.map((e) => e.recipe_id),
  );
  assert.deepEqual(user.dietary_restrictions, ["soy"]);
  assert.deepEqual(user.dietary_preferences, []);
  const prefs = d.forPlan(user, p);
  assert.deepEqual(prefs.dietary_restrictions, ["soy", "peanuts"]);
  assert.deepEqual(prefs.dietary_preferences, ["vegan"]);
  const basket = k.shop(p, user, all);
  assert.deepEqual(
    basket.shopping_list_items.map(d.formatItem),
    draft.quote.items,
  );
  assert.equal(basket.estimate.cents, draft.quote.total_cents);
  assert.deepEqual(save(), { ...result, replayed: true });
  assert.equal(user.meal_plans.length, 1);
  assert.throws(() => save({ message: "Plan 2 dinners" }), { status: 409 });
  assert.throws(
    () =>
      d.swapPlan(
        p,
        { version: 1, entry_id: p.entries[0].id, new_recipe_id: "r2" },
        user,
        all,
      ),
    { status: 422 },
  );
  assert.equal(
    ask("Swap Monday to chicken and rice bowls", p).preview.action,
    "answer",
  );
  assert.equal(ask("Add 2 eggs to my list", p).preview.action, "answer");
  m.replan(p, user, all);
  for (const e of p.entries)
    assert(d.eligible(dish(e.recipe_id), prefs, p.max_minutes));
  assert.equal(
    k.snapshot(user, all, [], p.id).recipes.find((x) => x.id === "r2")
      .fits_plan,
    false,
  );
});
test("the parser keeps budgets, head counts, start dates, days and durations separate", () => {
  const { ask } = setup();
  for (const [message, days, people, start, time, budget] of [
    ["Plan 30 minute dinners", 5, 2, today, 30, null],
    ["Plan for three vegan dinners", 3, 2, today, 30, null],
    [
      "Plan 5 dinners for 4 starting Tuesday, no peanuts",
      5,
      4,
      "2026-12-15",
      30,
      null,
    ],
    [
      "Plan 3 dinners under 20 minutes starting 2026-12-21",
      3,
      2,
      "2026-12-21",
      19,
      null,
    ],
    [
      "Plan a week for one under $40.50 without leftovers",
      5,
      1,
      today,
      30,
      4050,
    ],
    [
      "Create two gluten free dinners for 3 tomorrow",
      2,
      3,
      "2026-12-15",
      30,
      null,
    ],
    ["Plan dinner for 8 next Monday", 1, 8, "2026-12-21", 30, null],
  ]) {
    const { preview } = ask(message);
    assert.equal(preview.action, "draft", message);
    const x = preview.draft;
    assert.deepEqual(
      [x.days, x.servings, x.start_date, x.max_minutes, x.budget_cents],
      [days, people, start, time, budget],
      message,
    );
  }
});
test("unsupported, ambiguous and medical requests never get an apply button", () => {
  const { ask, user } = setup();
  for (const message of [
    "Plan -2 dinners",
    "Plan 3 to 5 dinners",
    "Plan 8 dinners",
    "Plan 2 dinners for 12",
    "Plan a week for 2 for 3",
    "Plan 2 dinners under $30 under $40",
    "Plan dinners under $35.234",
    "Plan a week for $0",
    "Plan 3 dinners under $5 per meal",
    "Plan Monday and Tuesday",
    "Plan 3 dinners starting yesterday",
    "Plan dinner starting 2026-11-01",
    "Plan 3 halal dinners",
    "Plan 4 dinners without bananas and dragons",
    "Plan 2 soy-free dinners",
    "Plan 2 dinners safe for allergies",
    "Plan 2 dinners with leftovers and no leftovers",
    "Plan 3 dinners under 15 to 20 minutes",
    "Plan 3 dinners at most -20 minutes",
    "Plan 2 dinners with no gluten or soy",
    "Add an unknown thing",
    "Is my dinner safe for my allergy?",
  ]) {
    const { preview } = ask(message);
    assert.equal(preview.action, "answer", message);
    assert(!preview.proposal_id);
  }
  assert.deepEqual(user.meal_plans, []);
});
test("plans and groceries are rechecked on confirm and never trust a client recipe or price", () => {
  const { user, ask } = setup();
  const request = ask(week);
  assert.throws(() => request.save({ operation_id: "-".repeat(36) }), {
    status: 400,
  });
  assert.throws(() => request.save({ proposal_id: "f".repeat(64) }), {
    status: 409,
  });
  assert.throws(() => request.save({ message: "Plan a week for one" }), {
    status: 409,
  });
  user.pantry.push({ name: "rice", quantity: 1, unit: "cup" });
  assert.throws(() => request.save(), { status: 409 });
  assert.equal(user.meal_plans.length, 0);
  ask(week).save({ draft: { recipe_ids: ["r2"], days: 1 }, budget_cents: 1 });
  const p = user.meal_plans[0];
  assert.equal(p.budget_cents, 3500);
  assert(!p.recipe_ids.includes("r2"));
  const change = ask("Swap today", p);
  assert.equal(change.preview.action, "swap");
  assert.throws(() => change.save({ recipe_id: "r2" }), { status: 422 });
  assert.equal(p.version, 1);
  p.checked = ["new check"];
  assert.throws(
    () => change.save({ recipe_id: change.preview.recipes[0].id }),
    { status: 409 },
  );
});
test("shopping impact includes linked portions, reserves other dinners' stock and skips unavailable replacements", () => {
  const { user, ask } = setup({
    pantry: [{ name: "chickpeas", quantity: 15, unit: "oz" }],
  });
  const p = m.generate(
    {
      days: 3,
      start_date: today,
      servings: 2,
      recipe_ids: ["d1", "d2"],
      max_minutes: 35,
      leftovers: true,
    },
    user,
    all,
  );
  user.meal_plans.push(p);
  const before = structuredClone(p);
  const proposal = ask("Swap Monday for chickpea spinach skillet", p);
  assert.equal(proposal.preview.action, "swap");
  assert.deepEqual(p, before);
  const idea = proposal.preview.recipes[0];
  assert.equal(idea.id, "d2");
  assert.equal(
    idea.missing_cents,
    m.evaluate(dish("d2"), user, 4, []).missing_cents,
  );
  assert(idea.changes.added.some((s) => s.includes("chickpeas")));
  assert(idea.changes.removed.some((s) => s.includes("rice")));
  const old = k.shop(p, user, all);
  const receipt = proposal.save({ recipe_id: "d2" });
  assert.equal(p.version, 2);
  assert.deepEqual(p.recipe_ids, ["d2", "d2", "d2"]);
  const updated = k.shop(p, user, all);
  assert.equal(idea.changes.total_cents, updated.estimate.cents);
  assert.equal(
    idea.changes.delta_cents,
    updated.estimate.cents - old.estimate.cents,
  );
  assert.deepEqual(proposal.save({ recipe_id: "d2" }), {
    ...receipt,
    replayed: true,
  });
  assert.equal(p.version, 2);
  user.kitchen.prices.push(
    m.observation({
      name: "rice",
      store: "Campus",
      quantity: 2,
      unit: "cup",
      stock: "unavailable",
    }),
  );
  p.store = "Campus";
  assert.equal(
    ask("Swap Monday for black bean rice bowls", p).preview.action,
    "answer",
  );
});
test("a measured extra is intentional, deduplicated on retry, and checked against known food conflicts", () => {
  const { ask, user } = setup({
    dietary_preferences: ["vegan", "gluten-free"],
    dietary_restrictions: ["peanut", "soy", "sesame"],
  });
  ask(week).save();
  const p = user.meal_plans[0];
  for (const item of [
    "2 eggs",
    "2 cups of milk",
    "1 cup of cheese",
    "1 tbsp honey",
    "1 lb chicken breast",
    "1 lb shrimp",
    "1 cup of oats",
    "2 slices of bread",
    "2 tbsp of peanut butter",
    "1 cup of hummus",
    "1 lb of tofu",
    "2 l of hydrogen",
    "-2 cups rice",
    "1/0 cup of rice",
    "3 bananas and two apples",
    "0 eggs",
  ]) {
    assert.equal(
      ask("Add " + item + " to my list", p).preview.action,
      "answer",
      item,
    );
  }
  const extra = ask("Add two cups of rice to my list", p);
  assert.equal(extra.preview.action, "extra");
  assert.deepEqual(user.shopping_list_items, []);
  const receipt = extra.save({
    item: { name: "egg", quantity: 1, unit: "count" },
  });
  assert.equal(receipt.action, "extra");
  assert.equal(extra.save().replayed, true);
  assert.equal(user.shopping_list_items.length, 1);
  assert.equal(user.shopping_list_items[0].name, "rice");
  assert.equal(user.shopping_list_items[0].quantity, 2);
  const half = ask("Add 1/2 cup of rice", p);
  assert.equal(half.preview.item.quantity, 0.5);
  user.dietary_restrictions.push("rice");
  assert.throws(() => half.save(), { status: 409 });
  assert.equal(user.shopping_list_items.length, 1);
});

function start(user, recipe = "d1", extra = {}) {
  const p = m.generate(
    {
      days: 3,
      servings: 2,
      leftovers: true,
      start_date: today,
      max_minutes: 35,
      recipe_id: recipe,
      ...extra,
    },
    user,
    all,
  );
  user.meal_plans.push(p);
  return p;
}
test("a natural ingredient edit previews the measured variation and commits it to both nights only once", () => {
  const { user, ask } = setup();
  const plan = start(user);
  const before = structuredClone(user);
  const edit = ask("Replace the black beans with pinto beans on Monday", plan);
  const alt = ask("Use pinto beans instead of black beans tonight", plan);
  const [idea] = edit.preview.recipes;
  assert.equal(idea.id, "d1.pinto-beans");
  assert.equal(alt.preview.recipes[0].id, idea.id);
  assert.equal(idea.dish.substitution.from, "black beans");
  assert.equal(idea.servings, 4);
  assert(idea.changes.added.some((row) => row.includes("pinto beans")));
  assert(idea.dish.steps.some((s) => /pinto beans/i.test(s.instruction)));
  assert.deepEqual(user, before);
  assert.throws(() => edit.save({ recipe_id: "d6.pinto-beans" }), {
    status: 422,
  });
  const receipt = edit.save({ recipe_id: idea.id, dish: { steps: [] } });
  assert.equal(receipt.plan_id, plan.id);
  assert.deepEqual(user.kitchen.recipes, [idea.id]);
  assert.deepEqual(plan.recipe_ids.slice(0, 2), [idea.id, idea.id]);
  const current = require("../backend/recipe-studio").withKitchen(
    seedRecipes,
    user,
  );
  assert.equal(
    k.shop(plan, user, current).estimate.cents,
    idea.changes.total_cents,
  );
  assert(edit.save({ recipe_id: idea.id }).replayed);
  const undo = local(
    { local_date: today, message: "Swap pinto beans for black beans tonight" },
    user,
    plan,
    current,
  );
  assert.equal(undo.recipes[0].id, "d1");
});
test("bowl requests choose matching measured components and substitutions keep the other slots intact", () => {
  const { user, ask } = setup({ dietary_restrictions: ["peanut", "sesame"] });
  const request = "a high protein bowl with tofu and spinach in 30 minutes";
  const ideas = ask("Make me " + request);
  assert.equal(ideas.preview.action, "suggest");
  assert.equal(ideas.preview.recipes.length, 3);
  for (const { dish } of ideas.preview.recipes) {
    assert.equal(dish.components.protein, "tofu");
    assert.equal(dish.components.base, "greens");
    assert(d.eligible(dish, user, 30));
  }
  const plan = start(user);
  const change = ask("Swap today for " + request, plan);
  const first = change.preview.recipes[0];
  change.save({ recipe_id: first.id });
  const current = require("../backend/recipe-studio").withKitchen(
    seedRecipes,
    user,
  );
  const result = local(
    { message: "Swap tofu for chickpeas tonight", local_date: today },
    user,
    plan,
    current,
  );
  assert.equal(result.action, "swap");
  const next = result.recipes[0];
  assert.deepEqual(next.dish.components, {
    ...first.dish.components,
    protein: "chickpeas",
  });
  assert(!next.dish.ingredients.some((i) => i.name === "tofu"));
  assert.equal(
    k.shop(plan, user, current).estimate.cents,
    first.changes.total_cents,
  );
  assert.equal(plan.recipe_ids[1], first.id);
});
test("unsupported ingredient changes and unrecognized dietary requests never become ordinary swaps", () => {
  const { ask, user } = setup({ dietary_restrictions: ["soy"] });
  const plan = start(user);
  const original = structuredClone(user);
  for (const text of [
    "Replace black beans with chicken on Monday",
    "Substitute a dragon for black beans today",
    "Use peanuts instead of rice today",
    "Make a bowl with tofu and rice",
    "Make a bowl with chicken and tofu",
    "Swap Monday for a bowl without soy and dragons",
    "Swap today for a soy-free bowl with tofu",
    "Find a low sodium dinner",
    "Swap today for a peanut free dinner",
    "I cannot eat fish, swap Monday",
    "Make a bowl with tofu under 1 minute",
    "Swap chickpeas for white beans on Monday",
  ]) {
    const v = ask(text, plan).preview;
    assert.equal(v.action, "answer", text);
    assert(!v.proposal_id, text);
  }
  assert.deepEqual(user, original);
  const preview = ask("Replace black beans with pinto beans tonight", plan);
  user.dietary_restrictions.push("pinto beans");
  assert.throws(() => preview.save({ recipe_id: "d1.pinto-beans" }), {
    status: 409,
  });
  assert.equal(plan.recipe_ids[0], "d1");
  assert.deepEqual(user.kitchen.recipes, []);
});
test("informational questions about the current week cannot produce a replacement proposal", () => {
  const { user, ask } = setup();
  const p = m.generate(
    {
      start_date: today,
      days: 3,
      servings: 2,
      leftovers: true,
      recipe_id: "d1",
      max_minutes: 35,
      budget_cents: 1700,
    },
    user,
    all,
  );
  p.entries[0].locked = true;
  p.progress = { [p.entries[0].id]: { step: 1 } };
  p.purchases = [
    { id: randomUUID(), total_cents: 930, items: [] },
    { id: randomUUID(), items: [] },
  ];
  user.meal_plans = [p];
  const before = structuredClone(user);
  for (const [message, pattern] of [
    ["What's for dinner tonight?", /Black bean rice bowls/],
    ["What’s for dinner tonight?", /step 2/],
    ["What are we having tomorrow?", /original batch first/],
    ["How much protein is in Monday's dinner?", /21 g protein/],
    ["What ingredients do I need tonight?", /rice/],
    ["How many nights do I cook this week?", /2 cook nights and 1 reheat/],
    ["What is my average dinner this week?", /kcal/],
    ["What am I eating on Friday?", /couldn't match/],
    ["What do I eat on Monday and Wednesday?", /one date/],
  ]) {
    const result = ask(message, p).preview;
    assert.equal(result.action, "planner", message);
    assert.match(result.message, pattern);
    assert.equal(result.proposal_id, undefined);
    assert.deepEqual(result.recipes, []);
  }
  for (const q of [
    "Am I over budget?",
    "How much have I spent?",
    "Check my budget",
    "How much is left in my budget?",
    "What is my grocery total?",
  ]) {
    const r = ask(q, p).preview;
    assert.equal(r.action, "shopping", q);
    assert.match(r.message, /\$9.30 recorded/);
    assert.match(r.message, /projected \(partial\)/);
    assert.match(r.message, /1 receipt missing/);
    assert.match(r.message, /\$17.00 target/);
    assert.equal(r.proposal_id, undefined);
  }
  assert.equal(ask("What's for dinner tonight?").preview.action, "answer");
  assert.deepEqual(user, before);
  user.dietary_restrictions = ["rice"];
  assert.match(
    ask("What's for dinner tomorrow?", p).preview.message,
    /conflicts/,
  );
  user.dietary_restrictions = [];
  p.completions = {
    [p.entries[0].id]: { recorded_at: "2020-11-01T00:00:00.000Z" },
  };
  assert.match(
    ask("What's for dinner tomorrow?", p).preview.message,
    /Discard/,
  );
});
