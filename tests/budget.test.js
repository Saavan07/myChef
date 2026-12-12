const { test } = require("node:test");
const assert = require("node:assert/strict");
const d = require("../backend/meal-domain");
const m = require("../backend/market");
const core = require("../backend/kitchen-core");
const { basket } = require("../backend/budget");
const { local } = require("../backend/local-helper");
const { confirm } = require("../backend/kitchen-requests");
const { randomUUID } = require("node:crypto");
const s = require("../backend/recipe-studio");
const all = s.withKitchen(require("../backend/seedRecipes").seedRecipes);
const user = () => ({
  pantry: [],
  dietary_restrictions: [],
  dietary_preferences: [],
  favorites: ["n01", "n06", "n03", "r5", "n04"],
  shopping_list_items: [],
  kitchen: { prices: [], recipes: [] },
  meal_plans: [],
});
const options = {
  start_date: "2026-12-14",
  days: 5,
  servings: 2,
  max_minutes: 35,
  leftovers: false,
  cuisines: ["Mexican"],
};
const cost = (plan, u) => core.shop(plan, u, all).estimate.cents;
const request = (p) => ({
  message: "Find a cheaper swap",
  local_date: options.start_date,
  plan_id: p.id,
});
test("a second pass brings tractable baskets under target without overriding explicit choices or adding repeats", () => {
  const u = user();
  for (const budget of [1500, 1800, 2000, 2300]) {
    const plan = m.generate({ ...options, budget_cents: budget }, u, all);
    assert(cost(plan, u) <= budget);
    assert.equal(new Set(plan.recipe_ids).size, 5);
  }
  const pinned = m.generate(
    { ...options, budget_cents: 50, recipe_id: "n01" },
    u,
    all,
  );
  assert.equal(pinned.recipe_ids[0], "n01");
  assert(cost(pinned, u) > 50);
  const ids = ["n01", "r1", "d8", "d1", "n03"];
  assert.deepEqual(
    m.generate({ ...options, budget_cents: 200, recipe_ids: ids }, u, all)
      .recipe_ids,
    ids,
  );
});
test("basket search agrees with independently rebuilding each grocery list across batch sizes, pantry units, extras and store prices", () => {
  const u = user();
  u.kitchen.prices = [
    m.observation({
      name: "rice",
      unit: "tbsp",
      quantity: 60,
      stock: "available",
      store: "Green",
      cents: 528,
    }),
  ];
  u.pantry = [
    { name: "rice", unit: "tbsp", quantity: 24 },
    { name: "olive oil", unit: "tsp", quantity: 6 },
    { name: "chicken breast", unit: "g", quantity: 250 },
  ];
  u.shopping_list_items = [
    { name: "rice", quantity: 0.25, unit: "cup", id: "extra" },
  ];
  let checks = 0;
  for (const servings of [1, 3, 6]) {
    const p = m.generate(
      {
        ...options,
        servings,
        leftovers: true,
        store: "Green",
        recipe_ids: ["n01", "d1", "r2"],
      },
      u,
      all,
    );
    const cart = basket(u, p, all, m.price);
    assert.equal(cart.total(), cost(p, u));
    for (const e of p.entries.filter((v) => v.kind === "cook")) {
      for (const dish of d.matchingRecipes(all, u, p.max_minutes)) {
        const copy = structuredClone(p);
        d.swapPlan(
          copy,
          { entry_id: e.id, version: p.version, new_recipe_id: dish.id },
          u,
          all,
        );
        assert.equal(
          cart.total(e, dish),
          cost(copy, u),
          dish.id + " with batch " + e.servings,
        );
        ++checks;
      }
    }
  }
  assert(checks >= 200);
});
test("cheaper dinner preview protects locks, started meals, history, linked leftovers and personal filters", () => {
  const u = user();
  const plan = m.generate(
    {
      ...options,
      days: 7,
      leftovers: true,
      recipe_ids: ["n01", "r2", "r5", "n04"],
    },
    u,
    all,
  );
  plan.filters = {
    dietary_preferences: ["gluten-free"],
    dietary_restrictions: [],
  };
  const [editable, , locked, , started, , served] = plan.entries;
  locked.locked = true;
  plan.progress[started.id] = {
    recipe_id: started.recipe_id,
    servings: started.servings,
    step: 1,
    revision: 1,
  };
  plan.completions = {
    [served.id]: { kind: "cook", recipe_id: served.recipe_id },
  };
  u.meal_plans.push(plan);
  const before = structuredClone(u);
  const intent = request(plan);
  const result = local(intent, u, plan, all);
  assert.equal(result.action, "swap");
  assert.equal(result.entry_id, editable.id);
  assert.deepEqual(u, before);
  const [replacement] = result.recipes;
  const initial = cost(plan, u);
  assert(
    d.eligible(
      all.find((r) => r.id === replacement.id),
      d.forPlan(u, plan),
      plan.max_minutes,
    ),
  );
  const submit = {
    ...intent,
    recipe_id: replacement.id,
    operation_id: randomUUID(),
    proposal_id: result.proposal_id,
  };
  confirm(submit, u, all, [], local);
  assert.equal(plan.recipe_ids[1], replacement.id);
  assert.deepEqual(
    plan.recipe_ids.slice(2),
    before.meal_plans[0].recipe_ids.slice(2),
  );
  assert.equal(cost(plan, u) - initial, replacement.changes.delta_cents);
  assert(replacement.changes.delta_cents < 0);
  assert.deepEqual(plan.progress, before.meal_plans[0].progress);
  editable.locked = true;
  assert.equal(local(intent, u, plan, all).action, "answer");
});
test("unpriced and unavailable items never produce false savings", () => {
  const u = user();
  const p = m.generate({ ...options, recipe_id: "n01" }, u, all);
  u.shopping_list_items.push({
    id: "q",
    name: "wild herbs",
    quantity: 1,
    unit: "cup",
  });
  assert.equal(local(request(p), u, p, all).action, "answer");
  u.shopping_list_items = [];
  p.store = "Market";
  u.kitchen.prices = [
    m.observation({
      name: "salmon",
      quantity: 1,
      unit: "lb",
      store: p.store,
      stock: "unavailable",
    }),
  ];
  assert.equal(local(request(p), u, p, all).action, "answer");
});
test("checklists keep manual items separate and compatible quantities share retail packages", () => {
  const u = user();
  const obs = m.observation({
    store: "Market",
    name: "rice",
    quantity: 2,
    unit: "cup",
    cents: 219,
    stock: "available",
  });
  u.kitchen.prices = [obs];
  const receipt = m.quote(
    [
      { name: "rice", unit: "cup", quantity: 1 },
      { name: "rice", unit: "tbsp", quantity: 16, manual: true },
    ],
    u.kitchen.prices,
    "Market",
  );
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.package_total, 219);
  assert.equal(receipt.cents, 220);
  const p = m.generate({ ...options, recipe_id: "d1" }, u, all);
  p.checked = [core.shop(p, u, all).shopping_list_items[0].key];
  const change = { version: 1, action: "store", store: "Market" };
  core.editPlan(u, p, change, all);
  assert.equal(p.version, 2);
  assert.equal(p.store, "Market");
  assert.equal(core.shop(p, u, all).estimate.recorded, 1);
  assert.equal(core.shop(p, u, all).shopping_list_items[0].checked, true);
  assert.throws(() => core.editPlan(u, p, change, all), { status: 409 });
  assert.throws(() =>
    core.editPlan(u, p, { ...change, version: 2, store: "unknown" }, all),
  );
  core.editPlan(u, p, { ...change, version: 2, store: null }, all);
  assert.equal(core.shop(p, u, all).estimate.recorded, 0);
});
test("known receipt totals and missing totals are distinct, including free items", () => {
  const { spending } = require("../backend/budget");
  const plan = {
    purchases: [{ total_cents: 250 }, {}, { total_cents: 0 }],
    budget_cents: 300,
  };
  assert.deepEqual(spending(plan, { cents: 150 }), {
    spent_cents: 250,
    projected_cents: 400,
    partial: true,
    missing_totals: 1,
    remaining_cents: 50,
  });
  plan.purchases[1].total_cents = 100;
  assert.equal(spending(plan).remaining_cents, 0);
  assert.equal(spending(plan).partial, false);
  assert.equal(spending(plan, { unpriced: 1 }).partial, true);
  assert.equal(spending({}).remaining_cents, null);
});
test("a receipt edit leaves amounts and checks alone, replanning protects a paused cook and uses the unspent budget", () => {
  const u = user();
  const p = m.generate({ ...options, budget_cents: 3000 }, u, all);
  const first = p.entries[0];
  p.progress = {
    [first.id]: {
      recipe_id: first.recipe_id,
      servings: first.servings,
      timer_paused_seconds: 360,
      step: 1,
    },
  };
  const kept = structuredClone(first);
  p.checked = ["tea"];
  const id = randomUUID();
  p.purchases = [{ id, items: [], total_cents: null }];
  core.editPlan(
    u,
    p,
    {
      action: "receipt",
      version: p.version,
      receipt_id: id,
      total_cents: 1340,
    },
    all,
    [],
  );
  assert.deepEqual(p.checked, ["tea"]);
  assert.deepEqual(u.pantry, []);
  const expected = structuredClone(p);
  expected.budget_cents -= 1340;
  expected.purchases = [];
  m.replan(expected, u, all);
  core.editPlan(u, p, { action: "replan", version: p.version }, all, []);
  assert.deepEqual(p.entries[0], kept);
  assert.deepEqual(p.recipe_ids, expected.recipe_ids);
  assert.equal(p.progress[first.id].timer_paused_seconds, 360);
  const list = core.shop(p, u, all);
  assert.equal(list.spending.projected_cents, list.estimate.cents + 1340);
  core.editPlan(
    u,
    p,
    {
      action: "receipt",
      version: p.version,
      receipt_id: id,
      total_cents: null,
    },
    all,
    [],
  );
  assert.equal(core.shop(p, u, all).spending.missing_totals, 1);
});
