// A backup is external input even after successful decryption. Rebuild records
// from an allowlist. Recipes, steps and dietary tags always come from this app.
const d = require("../../backend/meal-domain");
const k = require("../../backend/kitchen-domain");
const m = require("../../backend/market");
const studio = require("../../backend/recipe-studio");
const { seedRecipes } = require("../../backend/seedRecipes");

function check(condition) {
  if (!condition)
    throw new d.InputError("This backup has an invalid kitchen record.");
}
function object(value) {
  check(value && typeof value === "object" && !Array.isArray(value));
  return value;
}
function list(value, max) {
  check(Array.isArray(value) && value.length <= max);
  return value;
}
function int(value, min, max) {
  return d.number(value, "Backup value", min, max, true);
}
function stamp(value) {
  check(typeof value === "string" && new Date(value).toISOString() === value);
  return value;
}
function day(value) {
  return d.dateString(value).toISOString().slice(0, 10);
}
function amount(item) {
  const { name, unit } = d.ingredient({ ...item, quantity: 1 });
  return { name, unit, quantity: d.number(item.quantity, "Amount", 0, 100000) };
}
function restore(source, fresh) {
  const seen = new Set();
  function unique(id) {
    check(
      typeof id === "string" &&
        /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) &&
        !seen.has(id.toLowerCase()),
    );
    seen.add(id.toLowerCase());
    return id;
  }
  const user = fresh();
  check(source.schema === user.schema && source.id === user.id);
  const all = [...seedRecipes];
  for (const id of list(source.kitchen.recipes, 500)) {
    const r = studio.resolve(id, seedRecipes);
    check(r.id === id && r.custom && !user.kitchen.recipes.includes(id));
    all.push(r);
    user.kitchen.recipes.push(id);
  }
  const recipes = new Map(all.map((r) => [r.id, r]));
  function recipe(id) {
    const r = recipes.get(id);
    check(!!r);
    return r;
  }
  Object.assign(user, d.preferences(source, all));
  user.favorites = [
    ...new Set(list(source.favorites, 600).map((id) => recipe(id).id)),
  ];
  user.pantry = list(source.pantry, 200).map((i) => ({
    id: unique(i.id),
    ...amount(i),
    ...(i.use_first === true ? { use_first: true } : {}),
  }));
  user.shopping_list_items = list(source.shopping_list_items, 100).map((i) => ({
    id: unique(i.id),
    ...d.ingredient(i),
  }));
  user.kitchen.prices = list(source.kitchen.prices, 300).map((i) => ({
    id: unique(i.id),
    ...m.observation(i),
    recorded_at: stamp(i.recorded_at),
  }));
  check(new Set(user.kitchen.prices.map((i) => i.store)).size <= 12);
  const finished = new Set();
  function meal(event, entry) {
    const r = recipe(event.recipe_id);
    check(event.kind === "cook" || event.kind === "leftover");
    const id = entry ? entry.id : unique(event.entry_id);
    check(
      id === event.entry_id &&
        (!entry || (entry.recipe_id === r.id && entry.kind === event.kind)),
    );
    finished.add(id);
    return {
      entry_id: id,
      recipe_id: r.id,
      recipe_name: r.name,
      kind: event.kind,
      servings: int(event.servings, 1, 16),
      recorded_at: stamp(event.recorded_at),
      feedback: k.feedback(event.feedback),
      used_ingredients: list(event.used_ingredients, 100).map((i) => {
        const a = amount(i);
        return { ...a, key: d.ingredientKey(a) };
      }),
      deducted: list(event.deducted, 200).map((i) => ({
        ...amount(i),
        ...(i.use_first === true ? { use_first: true } : {}),
      })),
      untracked: list(event.untracked, 100).map(amount),
      ...(!entry ? { date: day(event.date), plan_id: null } : {}),
    };
  }
  user.archive = list(source.archive, 20000).map((event) => meal(event));
  user.meal_plans = list(source.meal_plans, 100).map((p) => {
    const plan = {
      id: unique(p.id),
      version: int(p.version, 1, 1e9),
      start_date: day(p.start_date),
      servings: int(p.servings, 1, 8),
      max_minutes: int(p.max_minutes, 10, 120),
      created_at: stamp(p.created_at),
      goal: p.goal,
      store: p.store == null ? null : d.text(p.store, "Store", 50),
      cuisines: list(p.cuisines, 6),
      budget_cents:
        p.budget_cents == null ? null : int(p.budget_cents, 1, 1000000),
      entries: [],
      progress: {},
      completions: {},
      checked: [],
      purchases: list(p.purchases ?? [], 50).map((receipt) => ({
        id: unique(receipt.id),
        recorded_at: stamp(receipt.recorded_at),
        total_cents: k.receiptTotal(receipt.total_cents),
        items: list(receipt.items, 100).map(d.ingredient),
      })),
    };
    if (p.filters) plan.filters = d.preferences(p.filters, all);
    check(
      m.goals.includes(plan.goal) &&
        plan.cuisines.every(
          (x) =>
            typeof x === "string" &&
            (x === "Everyday" || Object.hasOwn(m.cuisines, x)),
        ),
    );
    const date = d.dateString(plan.start_date);
    check(list(p.entries, 7).length > 0);
    for (const e of p.entries) {
      const r = recipe(e.recipe_id),
        prior = plan.entries.at(-1);
      check(
        r.meal_type === "dinner" && r.prep_time_minutes <= plan.max_minutes,
      );
      check(day(e.date) === date.toISOString().slice(0, 10));
      date.setUTCDate(date.getUTCDate() + 1);
      check(
        e.kind === "cook"
          ? e.source_entry_id == null
          : e.kind === "leftover" &&
              prior?.kind === "cook" &&
              prior.id === e.source_entry_id &&
              prior.recipe_id === r.id,
      );
      check(typeof e.locked === "boolean");
      const entry = {
        id: unique(e.id),
        date: e.date,
        kind: e.kind,
        recipe_id: r.id,
        source_entry_id: e.source_entry_id ?? null,
        locked: e.locked,
      };
      plan.entries.push(entry);
      const recorded = p.completions?.[entry.id];
      if (recorded) {
        const item = meal(recorded, entry);
        if (entry.kind === "leftover")
          check(
            !!plan.completions[prior.id] && item.servings === plan.servings,
          );
        check(
          item.servings === plan.servings ||
            item.servings === plan.servings * 2,
        );
        plan.completions[entry.id] = item;
      }
      const progress = p.progress?.[entry.id];
      if (progress)
        plan.progress[entry.id] = {
          step: int(
            progress.step,
            0,
            e.kind === "leftover" ? 0 : r.steps.length - 1,
          ),
          revision: int(progress.revision ?? 0, 0, 1e9),
          completed: !!recorded,
          recipe_id: r.id,
          servings: int(progress.servings, 1, 16),
          timer_ends_at: null,
          timer_paused_seconds: null,
        };
    }
    check(
      Object.keys(object(p.completions ?? {})).length ===
        Object.keys(plan.completions).length,
    );
    d.syncPlan(plan);
    const current = new Set(
      d
        .shoppingList(plan, all, user.pantry, user.shopping_list_items)
        .shopping_list_items.map((i) => i.key),
    );
    plan.checked = [
      ...new Set(list(p.checked, 500).filter((key) => current.has(key))),
    ];
    return plan;
  });
  for (const [entry, revision] of Object.entries(object(source.photos))) {
    check(finished.has(entry));
    user.photos[entry] = unique(revision);
  }
  return user;
}
module.exports = { restore };
