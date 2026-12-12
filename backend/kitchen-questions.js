// Answers are calculated from this kitchen only. An informational question
// never gets a proposal ID, so it cannot be submitted as a change.
const d = require("./meal-domain");
const k = require("./kitchen-domain");
const m = require("./market");
const core = require("./kitchen-core");
const answer = (message, action = "answer") => ({
  message,
  action,
  recipes: [],
});
const money = (cents) => "$" + (cents / 100).toFixed(2);
const plural = (count, noun) => count + " " + noun + (count === 1 ? "" : "s");
const facts = (n) =>
  n
    ? "About " +
      n.kcal +
      " kcal, " +
      n.protein +
      " g protein, " +
      n.carbs +
      " g carbs and " +
      n.fat +
      " g fat per serving."
    : "I don't have a complete nutrition estimate.";

function budgetAnswer(plan, user, all) {
  const list = core.shop(plan, user, all);
  if (list.warnings.length) return answer(list.warnings[0], "planner");
  const { estimate, spending } = list;
  const projection = spending.projected_cents;
  const lines = [
    money(spending.spent_cents) + " recorded for this plan.",
    "About " +
      money(estimate.cents) +
      " still to buy for the quantities listed.",
    money(projection) + " projected" + (spending.partial ? " (partial)." : "."),
  ];
  if (spending.missing_totals)
    lines.push(
      plural(spending.missing_totals, "receipt") + " missing a total.",
    );
  if (estimate.unpriced)
    lines.push(plural(estimate.unpriced, "item") + " without a price.");
  if (plan.budget_cents != null) {
    const diff = plan.budget_cents - projection;
    const target = money(plan.budget_cents) + " target";
    lines.push(
      diff < 0
        ? "That's " +
            (spending.partial ? "at least " : "") +
            money(-diff) +
            " over your " +
            target +
            "."
        : spending.partial
          ? "Your " + target + " might still be exceeded."
          : money(diff) + " left against your " + target + ".",
    );
  }
  if (estimate.examples)
    lines.push("Includes example prices. Full packages may cost more.");
  return answer(lines.join(" "), "shopping");
}

function question(input, user, plan, all, matches, today) {
  const q = input.replace(/[’]/g, "'").replace(/^please /, "");
  const budget =
    /^(?:am i (?:over|under|on|within) (?:my )?budget|how (?:much (?:have (?:i|we) spent|did (?:i|we) spend|(?:will|do) (?:my |the )?(?:groceries|dinners) cost|is left (?:in|of) (?:my |the )?budget|is (?:my |the )?(?:shopping list|grocery bill))|(?:is|are) (?:my |our |we )(?:budget|doing (?:on|with) (?:my |our |the )?budget))|(?:check|show)(?: me)? (?:my |the )?(?:budget|spending|grocery total)|what(?:'s| is) (?:my |the )?(?:budget|grocery total|projected total))(?: (?:this week|so far|on groceries|for (?:my|the|this) (?:week|plan)))?$/.test(
      q,
    );
  const nutrition =
    /\b(?:calories|kcal|protein|nutrition|carbs|macros|fat|fiber)\b/.test(q);
  const week =
    /\b(?:this week|the week|my week|this plan|my plan|on average|average dinner|cook nights|how many nights)\b/.test(
      q,
    );
  const meal =
    /^(?:what(?:'s| is| are| do| did| am| ingredients| meals| dinners| time)|when (?:do|am|are)|how (?:long|many|much)|do (?:i|we) (?:need|have)|is there|show (?:me )?(?:my |the )?(?:week|plan|dinner|nutrition|macros)|(?:dinner|leftovers|nutrition|macros) (?:for |on )?)/.test(
      q,
    );
  if (
    !budget &&
    (!meal ||
      (!/\b(?:dinners?|meals?|cooking|cook|leftovers?|eating|eat|having|plan|planned|scheduled|tonight|tomorrow|today|week|ingredients|servings|portions|reheats?)\b/.test(
        q,
      ) &&
        !nutrition &&
        !matches.length))
  )
    return null;
  if (
    /\b(?:change|replace|instead|swap|switch|new|suggest|ideas|could|can|make me)\b/.test(
      q,
    )
  )
    return null;
  if (!plan)
    return answer(
      "There isn't a dinner plan open. Try 'Plan 3 dinners for 2'.",
    );
  if (budget) return budgetAnswer(plan, user, all);
  if (matches.length > 1)
    return answer("Ask about one date or the week as a whole.", "planner");
  if (
    !matches.length &&
    week &&
    !/\b(?:today|tonight|tomorrow|yesterday|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)\b/.test(
      q,
    )
  ) {
    const o = m.overview(plan, all);
    const warning = core.shopping(user, plan, all).warnings[0];
    if (warning) return answer(warning, "planner");
    return answer(
      plural(o.batches, "cook night") +
        " and " +
        plural(o.reheats, "reheat") +
        ". " +
        (o.cooking_minutes == null
          ? ""
          : "About " +
            o.cooking_minutes +
            " minutes of cooking, excluding reheating. ") +
        "For an average dinner, " +
        facts(o.average).replace(/^About/, "expect about"),
      "planner",
    );
  }
  const specified =
    /\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|tomorrow|yesterday|20\d\d-\d\d-\d\d)\b/.test(
      q,
    );
  const e =
    matches[0] || (!specified && plan.entries.find((x) => x.date === today));
  if (!e)
    return answer(
      "I couldn't match that day in the open plan. Check the dates or open a different week.",
      "planner",
    );
  const r = all.find((recipe) => recipe.id === e.recipe_id);
  if (!r)
    return answer(
      "That recipe is unavailable. Review this dinner in the planner.",
      "planner",
    );
  const done = k.completeEntry(plan, e.id);
  if (!done && !d.eligible(r, d.forPlan(user, plan), plan.max_minutes))
    return answer(
      "This dinner conflicts with your current settings. Review it before cooking.",
      "planner",
    );
  const warning = k.leftoverWarning(plan, e);
  if (warning) return answer(warning, "planner");
  const lines = [r.name + "."];
  if (done) lines.push("Already recorded in your journal.");
  if (e.kind === "leftover") {
    lines.push("Reheat " + plural(e.servings, "reserved serving") + ".");
    if (!done && !k.completeEntry(plan, e.source_entry_id))
      lines.push("Cook and record the original batch first.");
  } else {
    lines.push(
      "About " +
        r.prep_time_minutes +
        " minutes for the recipe. " +
        plural(e.servings, "serving") +
        " in this batch.",
    );
    if (e.servings > plan.servings)
      lines.push(
        plural(e.servings - plan.servings, "serving") +
          " reserved for the next dinner.",
      );
    if (plan.progress?.[e.id] && !done)
      lines.push("Resume at step " + (plan.progress[e.id].step + 1) + ".");
    if (/\b(?:ingredients|need|buy|missing)\b/.test(q)) {
      const rows = k.cookingUsage(e, r, user.pantry);
      lines.push(
        "For this batch you'll need " + rows.map(d.formatItem).join(", ") + ".",
      );
    }
  }
  if (nutrition) lines.push(facts(r.nutrition));
  return answer(lines.join(" "), "planner");
}
module.exports = { question };
