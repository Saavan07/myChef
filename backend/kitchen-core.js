// Pure rules shared by the API and the offline iPhone kitchen.
// Persistence, access control and service integrations stay in their respective hosts.
const d = require("./meal-domain");
const k = require("./kitchen-domain");
const m = require("./market");
const { spending } = require("./budget");
const s = require("./recipe-studio");

function shopping(user, plan, all) {
  user = d.forPlan(user, plan);
  const warnings = k
    .remainingEntries(plan)
    .filter(
      (e) =>
        e.kind === "cook" &&
        !d.eligible(
          all.find((r) => r.id === e.recipe_id) || { ingredients: [] },
          user,
          plan.max_minutes,
        ),
    )
    .map(
      (e) =>
        `${e.date}: this saved dinner no longer matches your settings. Swap it before using this list.`,
    );
  return {
    ...(warnings.length
      ? { shopping_list_items: [], already_have_items: [] }
      : d.shoppingList(plan, all, user.pantry, user.shopping_list_items)),
    warnings,
  };
}

function shop(plan, user, all) {
  const list = shopping(user, plan, all);
  const prices = user.kitchen.prices;
  const stores = [...new Set(prices.map((i) => i.store))];
  const active = m.quote(list.shopping_list_items, prices, plan.store);
  const comparisons = stores.map((store) => {
    const { items, ...summary } = m.quote(
      list.shopping_list_items,
      prices,
      store,
    );
    return summary;
  });
  const { items, ...estimate } = active;
  return {
    ...list,
    shopping_list_items: items,
    comparisons,
    estimate,
    spending: spending(plan, estimate),
  };
}

function catalog(all) {
  const guest = { pantry: [], favorites: [], kitchen: { prices: [] } };
  return {
    recipes: all.map((r) => m.explain(r, guest)),
    options: s.options,
    cuisines: [...Object.keys(m.cuisines), "Everyday"],
    units: Object.keys(d.units),
  };
}
function snapshot(
  user,
  recipes,
  events,
  selected,
  {
    guest = false,
    circle = { people: [], items: [] },
    usage = [],
    assistant = false,
    stores = false,
  } = {},
) {
  const all = [...recipes];
  const plans = user.meal_plans.filter((p) => p.entries);
  const plan = plans.find((p) => p.id === selected) || plans.at(-1);
  const prefs = d.forPlan(user, plan);
  const explained = (recipe) => ({
    ...m.explain(recipe, user, plan?.servings || 1, plan?.store),
    fits_plan: d.matchesDiet(recipe, prefs),
    experience: m.experience(recipe.id, events),
  });
  const prices = user.kitchen.prices;
  const eligible = m.ranked(
    all.filter((r) => d.eligible(r, user)),
    user,
    {
      servings: plan?.servings || 1,
      goal: plan?.goal || "balanced",
      recent: events.filter((e) => e.kind === "cook").map((r) => r.recipe_id),
      history: events,
      max_minutes: plan?.max_minutes,
      cuisines: plan?.cuisines,
      store: plan?.store,
    },
  );
  let list = null;
  if (plan) {
    try {
      d.preferences(prefs, all);
      list = shop(plan, user, all);
    } catch (error) {
      if (!(error instanceof d.InputError)) throw error;
      list = {
        warnings: [error.message],
        already_have_items: [],
        shopping_list_items: [],
        comparisons: [],
        estimate: null,
      };
    }
  }
  const shared = new Set(
    circle.items.flatMap((x) =>
      x.body.recipe_id ? [x.body.recipe_id] : x.body.plan?.recipe_ids || [],
    ),
  );
  for (const id of shared)
    if (!all.some((r) => r.id === id))
      all.push({ ...s.resolve(id, all), shared_only: true });
  return {
    user_id: user.id,
    username: user.username,
    guest,
    dietary_preferences: user.dietary_preferences,
    dietary_restrictions: user.dietary_restrictions,
    ...k.pantryResult(user),
    favorites: user.favorites,
    manual: user.shopping_list_items,
    prices,
    recipes: all.map(explained),
    variants: s
      .variants(all)
      .filter((r) => d.eligible(r, user))
      .map(explained),
    recommendations: eligible
      .slice(0, 10)
      .map((x) => ({ id: x.recipe.id, reasons: x.reasons })),
    plans: plans.map((p) => ({
      id: p.id,
      start_date: p.start_date,
      servings: p.servings,
      count: p.entries.length,
      completed: Object.keys(p.completions || {}).length,
    })),
    legacy: user.meal_plans
      .filter((p) => !p.entries)
      .map((p) => ({ id: p.id, count: p.recipe_ids?.length || 0 })),
    plan: plan
      ? {
          ...plan,
          overview: m.overview(plan, all),
          leftover_warnings: Object.fromEntries(
            plan.entries
              .map((e) => [e.id, k.leftoverWarning(plan, e)])
              .filter(([, warning]) => warning),
          ),
        }
      : null,
    list,
    history: events,
    circle,
    usage,
    assistant,
    stores,
  };
}
function dietaryOptions(all) {
  return {
    diets: d.diets,
    exclusions: [
      ...new Set([
        ...Object.keys(d.exclusionGroups),
        ...Object.keys(d.families),
        ...Object.keys(require("./foods.json")),
        ...all.flatMap((r) => r.ingredients.map((i) => i.name).filter(Boolean)),
      ]),
    ].sort(),
  };
}
function cooking(plan, entryId, all, user) {
  const entry = plan.entries.find((e) => e.id === entryId);
  if (!entry) throw new d.InputError("Dinner not found.", 404);
  const recipe = all.find((r) => r.id === entry.recipe_id);
  if (!recipe?.base_servings)
    throw new d.InputError("Recipe not available for guided cooking.", 409);
  const completion = k.completeEntry(plan, entry.id);
  const warning = k.leftoverWarning(plan, entry);
  if (warning) throw new d.InputError(warning, 422);
  const prefs = d.forPlan(user, plan);
  if (!completion) d.preferences(prefs, all);
  if (!completion && !d.eligible(recipe, prefs, plan.max_minutes))
    throw new d.InputError(
      "This dinner no longer matches your dietary settings. Swap it before cooking.",
      422,
    );
  let progress = plan.progress?.[entryId];
  if (
    !progress ||
    progress.recipe_id !== recipe.id ||
    progress.servings !== entry.servings
  )
    progress = {
      recipe_id: recipe.id,
      servings: entry.servings,
      step: 0,
      completed: false,
      timer_ends_at: null,
    };
  const displayRecipe =
    entry.kind === "leftover"
      ? {
          ...recipe,
          steps: [
            {
              instruction:
                "Reheat your reserved portion until it reaches 165 F (74 C).",
              tip: "Use a food thermometer. Only use leftovers chilled within 2 hours (1 hour above 90 F) and refrigerated for at most 4 days. Discard if unsure.",
            },
          ],
        }
      : recipe;
  return {
    entry,
    recipe: displayRecipe,
    progress: { ...progress, revision: progress.revision ?? 0 },
    version: plan.version,
    completion,
    usage: k.cookingUsage(entry, recipe, user.pantry),
    pantry_revision: k.pantryRevision(user.pantry),
    source_finished:
      entry.kind !== "leftover" ||
      Boolean(k.completeEntry(plan, entry.source_entry_id)),
  };
}
function advance(user, plan, entryId, payload, all) {
  d.checkVersion(plan, payload?.version);
  const result = cooking(plan, entryId, all, user);
  if (result.completion)
    throw new d.InputError(
      "This dinner is already finished. Undo it before restarting.",
      409,
    );
  const progress = result.progress;
  if ((payload.revision ?? 0) !== progress.revision)
    throw new d.InputError(
      "Cooking progress changed on another device. Check the latest step and timer before trying again.",
      409,
    );
  progress.revision++;
  progress.step = d.number(
    payload.step,
    "Cooking step",
    0,
    result.recipe.steps.length - 1,
    true,
  );
  if (typeof payload.completed !== "boolean")
    throw new d.InputError("Choose a cooking status.");
  progress.completed = payload.completed;
  if (payload.timer_ends_at !== null)
    d.number(
      payload.timer_ends_at,
      "Timer",
      0,
      Date.now() + 24 * 60 * 60 * 1000,
      true,
    );
  const held = payload.timer_paused_seconds ?? null;
  if (held !== null) {
    d.number(held, "Paused timer", 1, 86400, true);
    if (payload.timer_ends_at !== null)
      throw new d.InputError("A timer can be running or paused, not both.");
  }
  progress.timer_paused_seconds = held;
  progress.timer_ends_at = payload.timer_ends_at;
  plan.progress ||= {};
  plan.progress[result.entry.id] = progress;
  return { ...result, progress };
}
function swap(plan, payload, user, all, auto = false) {
  const target = plan.entries.find((e) => e.id === payload.entry_id);
  if (
    !target ||
    !auto ||
    target.kind !== "cook" ||
    target.locked ||
    plan.completions?.[target.id]
  )
    return d.swapPlan(plan, payload, user, all, auto);
  d.checkVersion(plan, payload.version);
  const candidates = d
    .matchingRecipes(all, d.forPlan(user, plan), plan.max_minutes)
    .filter((r) => r.id !== target.recipe_id);
  const selected = m.ranked(
    candidates,
    user,
    m.replacementOptions(user, plan, target, all),
  )[0];
  if (!selected)
    throw new d.InputError(
      "No different dinner fits your dietary, time and store settings.",
      422,
    );
  return d.swapPlan(
    plan,
    { ...payload, new_recipe_id: selected.recipe.id },
    user,
    all,
  );
}
function editPlan(user, plan, payload, all, events) {
  d.checkVersion(plan, payload?.version);
  if (payload.action === "servings") {
    if (k.hasCompletions(plan))
      throw new d.InputError(
        "Portions are fixed after cooking starts. Create a new plan for a different number of people.",
        409,
      );
    plan.servings = d.number(payload.servings, "People", 1, 8, true);
  } else if (payload.action === "lock") {
    const entry = plan.entries.find(
      (e) => e.id === payload.entry_id && e.kind === "cook",
    );
    if (!entry || typeof payload.locked !== "boolean")
      throw new d.InputError("Choose a cooking day to keep.");
    entry.locked = payload.locked;
  } else if (payload.action === "fresh") {
    const entry = plan.entries.find((e) => e.id === payload.entry_id);
    if (!entry || entry.kind !== "leftover" || k.completeEntry(plan, entry.id))
      throw new d.InputError("Choose an unserved leftover night.", 409);
    const source = plan.entries.find((e) => e.id === entry.source_entry_id);
    if (
      !source ||
      (!k.completeEntry(plan, source.id) &&
        (source.locked || plan.progress?.[source.id]))
    )
      throw new d.InputError(
        "Finish or unlock the original batch before changing its size.",
        409,
      );
    const dish = d
      .matchingRecipes(all, d.forPlan(user, plan), plan.max_minutes)
      .find((r) => r.id === payload.new_recipe_id);
    if (!dish)
      throw new d.InputError(
        "Choose a dinner within your diet and time limit.",
        422,
      );

    // Evaluate the revised batch sizes before changing anything in the kitchen.
    const preview = d.syncPlan({
      ...plan,
      progress: {},
      entries: plan.entries.map((e) =>
        e === entry
          ? { ...e, kind: "cook", source_entry_id: null, recipe_id: dish.id }
          : { ...e },
      ),
    });
    const { stock } = m.replacementOptions(user, preview, entry, all);
    if (m.evaluate(dish, user, plan.servings, stock, plan.store).unavailable)
      throw new d.InputError(
        "This dinner needs an item marked unavailable at your store.",
        422,
      );
    Object.assign(entry, {
      kind: "cook",
      source_entry_id: null,
      recipe_id: dish.id,
      locked: false,
    });
    if (plan.progress) delete plan.progress[entry.id];
  } else if (payload.action === "receipt") {
    const receipt = plan.purchases?.find((r) => r.id === payload.receipt_id);
    if (!receipt || payload.total_cents === undefined)
      throw new d.InputError(
        "Choose a receipt and enter its total or clear the amount.",
      );
    receipt.total_cents = k.receiptTotal(payload.total_cents);
  } else if (payload.action === "store") {
    const name = payload.store;
    if (
      name !== null &&
      (typeof name !== "string" ||
        !user.kitchen.prices.some((i) => i.store === name))
    )
      throw new d.InputError("Select a saved store or use example prices.");
    plan.store = name;
  } else if (payload.action === "replan") {
    m.replan(plan, user, all, events);
  } else throw new d.InputError("Unknown plan change.");
  if (!["lock", "store", "receipt"].includes(payload.action)) plan.checked = [];
  plan.version++;
  return d.syncPlan(plan);
}
function tick(user, plan, payload, all) {
  if (payload?.version !== undefined) d.checkVersion(plan, payload.version);
  k.ensureRemainingMealsMatch(plan, all, user);
  const list = d.shoppingList(plan, all, user.pantry, user.shopping_list_items);
  if (
    typeof payload?.checked !== "boolean" ||
    !list.shopping_list_items.some((i) => i.key === payload.key)
  )
    throw new d.InputError(
      "The shopping list changed. Reload it before checking this item.",
      409,
    );
  plan.checked = (plan.checked || []).filter(
    (key) =>
      key !== payload.key &&
      list.shopping_list_items.some((i) => i.key === key),
  );
  if (payload.checked) plan.checked.push(payload.key);
  return { checked: plan.checked };
}
function updateNotes(plan, entryId, payload) {
  d.checkVersion(plan, payload?.version);
  const completion = k.completeEntry(plan, entryId);
  if (!completion)
    throw new d.InputError(
      "Finish this dinner before saving observations.",
      409,
    );
  completion.feedback = k.feedback(payload.feedback);
  plan.version++;
  return { completion, version: plan.version };
}
module.exports = {
  shopping,
  shop,
  catalog,
  snapshot,
  dietaryOptions,
  cooking,
  advance,
  swap,
  editPlan,
  tick,
  updateNotes,
};
