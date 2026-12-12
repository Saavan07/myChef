// Search one cooking-day change at a time. Keep measurements and rounding
// consistent with the actual merged grocery list, even when several meals
// draw on the last of an ingredient. No exhaustive search over whole weeks.
const d = require("./meal-domain");

function basket(user, plan, recipes, price) {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const ingredients = new Map();
  const prices = new Map();
  const scale = (i) => d.units[i.unit][1];
  for (const p of user.kitchen?.prices || []) {
    if (p.store === plan.store) prices.set(d.ingredientKey(p), [p]);
  }
  for (const r of recipes) {
    ingredients.set(
      r.id,
      r.ingredients.map((i) => ({
        key: d.ingredientKey(i),
        item: i,
        amount: (i.quantity * scale(i)) / r.base_servings,
      })),
    );
  }
  const stock = new Map();
  for (const p of user.pantry || []) {
    if (!p.quantity) continue;
    const id = d.ingredientKey(p);
    stock.set(id, (stock.get(id) || 0) + p.quantity * scale(p));
  }
  const batches = plan.entries.filter(
    (e) => e.kind === "cook" && !plan.completions?.[e.id],
  );
  const extra = (user.shopping_list_items || []).map((i) =>
    price(i, prices.get(d.ingredientKey(i)) || [], plan.store),
  );
  const fixed = extra.reduce((n, i) => n + (i.cents || 0), 0);
  const missing = extra.filter((i) => i.cents == null).length;
  function total(target, dish) {
    const rows = new Map();
    for (const e of batches) {
      const needs = ingredients.get(e === target ? dish.id : e.recipe_id);
      if (!needs) return null;
      for (const { key, item, amount } of needs) {
        const row = rows.get(key);
        if (row) row.quantity += amount * e.servings;
        else rows.set(key, { item, quantity: amount * e.servings });
      }
    }
    let cents = fixed;
    for (const [key, { item, quantity }] of rows) {
      const amount = (quantity - (stock.get(key) || 0)) / scale(item);
      if (amount <= 0.000001) continue;
      const cost = price(
        { ...item, quantity: d.round(amount) },
        prices.get(key) || [],
        plan.store,
      ).cents;
      if (cost == null) return null;
      cents += cost;
    }
    return cents;
  }
  function best(open, pool, threshold = null) {
    const before = total();
    if (
      before == null ||
      before <= 0 ||
      (threshold != null && before <= threshold)
    )
      return null;
    const used = new Set(batches.map((e) => e.recipe_id));
    let found = null;
    for (const entry of open) {
      if (!batches.includes(entry) || entry.locked || plan.progress?.[entry.id])
        continue;
      for (const dish of pool) {
        if (used.has(dish.id)) continue;
        const after = total(entry, dish);
        if (after == null || after >= before) continue;
        // If possible, reach the target with the smallest change in cost.
        // Otherwise choose the move that brings this basket closest.
        const rank =
          threshold != null && after <= threshold
            ? threshold - after
            : after + (threshold || 0);
        if (
          !found ||
          rank < found.rank ||
          (rank === found.rank && dish.id < found.dish.id)
        )
          found = {
            entry,
            previous: byId.get(entry.recipe_id),
            dish,
            before,
            after,
            rank,
          };
      }
    }
    return found;
  }
  return { total, best, missing };
}

function spending(plan, estimate = {}) {
  const receipts = plan.purchases || [];
  const spent = receipts.reduce((n, r) => n + (r.total_cents ?? 0), 0);
  const missing = receipts.filter((r) => r.total_cents == null).length;
  return {
    spent_cents: spent,
    missing_totals: missing,
    projected_cents: spent + (estimate.cents || 0),
    partial: missing > 0 || Boolean(estimate.unpriced),
    remaining_cents:
      plan.budget_cents == null ? null : Math.max(0, plan.budget_cents - spent),
  };
}

function improve(user, plan, all, pool, open, price) {
  if (plan.budget_cents == null || !open.length) return;
  const target = spending(plan).remaining_cents;
  const cart = basket(user, plan, all, price);
  const remaining = [...open];
  while (remaining.length) {
    const change = cart.best(remaining, pool, target);
    if (!change) break;
    change.entry.recipe_id = change.dish.id;
    remaining.splice(remaining.indexOf(change.entry), 1);
  }
}
module.exports = { basket, improve, spending };
