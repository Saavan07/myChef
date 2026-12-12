const d = require("./meal-domain");
const m = require("./market");
const requests = require("./kitchen-requests");
const { question } = require("./kitchen-questions");
const { recipeRequest } = require("./recipe-requests");
function lower(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[?.!,]/g, " ")
    .replace(
      /\b(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)[’']s\b/g,
      "$1",
    )
    .replace(/\s+/g, " ")
    .trim();
}
function dayName(date) {
  return new Date(date + "T12:00:00Z")
    .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
    .toLowerCase();
}
function findMatch(text, words) {
  return [...words]
    .sort((a, b) => b.length - a.length)
    .find((word) => (" " + text + " ").includes(" " + word + " "));
}
function local(payload, user, plan, all, history = []) {
  const input = lower(d.text(payload.message, "Request", 300));
  d.preferences(user, all);
  const today = d.dateString(payload.local_date),
    tomorrow = new Date(today.getTime() + 86400000).toISOString().slice(0, 10);
  const entries = plan?.entries || [];
  const includes = (word) => (" " + input + " ").includes(" " + word + " ");
  const matches = entries.filter(
    (e) =>
      includes(dayName(e.date)) ||
      includes(e.date) ||
      ((includes("today") || includes("tonight")) &&
        e.date === payload.local_date) ||
      (includes("tomorrow") && e.date === tomorrow),
  );
  const swap = /\b(swap|change|replace|switch)\b/.test(input);
  const dialog = (message) => ({ message, recipes: [], action: "answer" });
  if (
    /\b(allerg(y|ic|en|ies)|safe|spoiled|ill|medical|pregnant|disease|undercooked)\b/.test(
      input,
    )
  )
    return dialog(
      "I can't verify safety or medical suitability. Check ingredients, packaging and handling. I won't change your plan.",
    );
  const raw = payload.message
    .trim()
    .toLowerCase()
    .replace(/[?.!]+$/g, "")
    .replace(/\s+/g, " ");
  if (
    /^(?:please )?(?:(?:find|show|suggest) (?:me )?(?:a |one |the )?cheaper (?:swap|dinner|meal)|(?:lower|reduce|cut) (?:my |the )?(?:grocery|shopping) (?:cost|bill|total)|make (?:my |this )?(?:plan|week) cheaper|save money)$/.test(
      raw,
    )
  )
    return requests.cheaper(user, plan, all);
  const direct =
    requests.extraRequest(raw, d.forPlan(user, plan), plan, all) ||
    requests.draftRequest(raw, user, plan, all, today, history);
  if (direct) return direct;
  const info = question(input, user, plan, all, matches, payload.local_date);
  if (info) return info;
  if (matches.length || swap) user = d.forPlan(user, plan);
  if (!swap && /\b(shopping|groceries|buy|list)\b/.test(input)) {
    if (!plan) return dialog("Create a plan to build your grocery list.");
    const list = require("./kitchen-core").shop(plan, user, all);
    if (list.warnings.length) return dialog(list.warnings[0]);
    const rows = list.shopping_list_items.filter((i) => !i.checked);
    const est = list.estimate;
    return {
      ...dialog(
        rows.length
          ? "You have " +
              rows.length +
              " unchecked items, including " +
              rows
                .slice(0, 4)
                .map((i) => i.display)
                .join(", ") +
              ". " +
              (est.unpriced
                ? "Some items have no price."
                : "The full list is about $" +
                  (est.cents / 100).toFixed(2) +
                  " at " +
                  (est.examples
                    ? "example or mixed prices."
                    : "recorded prices."))
          : "Everything on your list is checked or covered.",
      ),
      action: "shopping",
    };
  }
  const hasDay =
    /(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|20\d\d-\d\d-\d\d)/.test(
      input,
    );
  if (matches.length > 1 || ((swap || hasDay) && !matches.length))
    return dialog(
      "Choose one cooking day in the open plan. Try ‘Swap Monday for something quicker’.",
    );
  if (
    !swap &&
    hasDay &&
    /^(?:what|who|when|how|why|is|can|could|should|do)\b/.test(input)
  )
    return dialog(
      "I couldn't tell if you wanted a change. Ask what's for dinner tonight or name a day to swap.",
    );
  const target = matches[0];
  if (
    target &&
    (target.kind !== "cook" || target.locked || plan.completions?.[target.id])
  )
    return dialog(
      "Choose an unfinished, unlocked cooking day. Change a leftover dinner on its original cooking day.",
    );
  const current = all.find((r) => r.id === target?.recipe_id);
  const withoutGluten = input.replace(/\bgluten[- ]free\b/g, "");
  if (
    /\b(?:keto|paleo|halal|kosher|pescatarian|sodium|calories?|diabetic|diabetes|low[- ](?:carb|fat|sugar)|\w+[- ]free|can't|cannot|except|minus|hold|omit|not|never|intoleran(?:ce|t))\b/.test(
      withoutGluten,
    )
  )
    return dialog(
      "I couldn't verify that restriction. Ask for a supported diet or say which ingredients to exclude, like 'without dairy and soy'.",
    );
  const recipe = recipeRequest(raw, {
    target,
    current,
    plan,
    user,
    all,
    history,
  });
  if (recipe) return recipe;
  const quicker = /\b(faster|quicker)\b/.test(input);
  const goal = /\b(cheap|cheaper|budget|cheapest|affordable)\b/.test(input)
    ? "budget"
    : includes("protein")
      ? "protein"
      : quicker || includes("quick")
        ? "quick"
        : "pantry";
  const time = input.match(
    /\b(under|within|in|less than|at most|up to)?\s*(\d{1,3})\s*(?:min|minute|minutes|mins)\b/,
  );
  const max = Math.min(
    plan?.max_minutes ?? 120,
    time
      ? Number(time[2]) - Number(["under", "less than"].includes(time[1]))
      : 120,
    quicker && current ? current.prep_time_minutes - 1 : 120,
  );
  const names = new Set([
    ...Object.keys(require("./foods.json")),
    ...Object.keys(d.families),
  ]);
  const restrictions = [...user.dietary_restrictions],
    required = [];
  let portion = input
    .replace(/\bwith (?:something|a meal|a dinner|one)\b/g, "for something")
    .replace(
      /\bwith (?=(?:vegan|gluten[- ]free|vegetarian|cheaper|quicker|faster|affordable|quick)\b)/g,
      "for ",
    )
    .replace(/\buse up /g, "use ");
  const removed = [
    ...portion.matchAll(
      /\b(?:without|avoid|no|excluding|exclude|skip) (.+?)(?= for | in | with | under | using | on |(?: and)? (?:without|avoid|no|excluding|exclude|skip) |$)/g,
    ),
  ];
  for (const clause of removed) {
    for (const part of clause[1].split(/\s+(?:or|and)\s+/)) {
      const term = d.normalizeName(part);
      if (!names.has(term) && !Object.hasOwn(d.exclusionGroups, term))
        return dialog(
          "I don't recognize that exclusion. Pick an ingredient in dietary settings before changing a dinner.",
        );
      restrictions.push(term);
    }
    portion = portion
      .replace(clause[0], "")
      .replace(/\s+and\s*$/, "")
      .trim();
  }
  const named = all.find((r) => portion.includes(lower(r.name)));
  const withFood = portion.match(
    /\b(?:using|with|use|include|featuring) (.+?)(?= for | in | under | on | within |$)/,
  );
  if (
    withFood &&
    !named &&
    !/\b(pantry|what i have|my ingredients)\b/.test(withFood[1])
  ) {
    for (const part of withFood[1].split(/\s+(?:and)\s+/)) {
      const term = d.normalizeName(
        part.replace(/^(my|some|the) /, "").replace(/ please$/, ""),
      );
      if (!names.has(term))
        return dialog(
          "I couldn't match that ingredient. Try ‘Find dinners with spinach’ or ‘Use my pantry’.",
        );
      required.push(term);
    }
  }
  if (!required.length && !named) {
    const term = findMatch(portion, names);
    if (term) required.push(term);
  }
  const prefs = d.preferences(
    {
      dietary_preferences: [
        ...new Set([
          ...user.dietary_preferences,
          ...d.diets.filter(
            (t) => includes(t) || includes(t.replace("-", " ")),
          ),
        ]),
      ],
      dietary_restrictions: [...new Set(restrictions)],
    },
    all,
  );
  const pool = all.filter(
    (r) =>
      r.id !== current?.id &&
      d.eligible(r, prefs, max) &&
      (!named || named.id === r.id) &&
      required.every((name) =>
        r.ingredients.some((i) => d.ingredientMatches(i.name, name)),
      ),
  );
  if (
    !swap &&
    !hasDay &&
    !time &&
    !named &&
    !required.length &&
    !removed.length &&
    !/\b(pantry|fast|protein|cheaper|cheap|budget|affordable|cook|meal|dinner|vegetarian|vegan|gluten|quick|suggest|ideas)\b/.test(
      input,
    )
  )
    return dialog(
      "I can suggest a dinner, check your shopping list or suggest a swap. Try ‘Use my pantry’.",
    );
  const servings = target?.servings || plan?.servings || 1;
  const candidates = m.ranked(pool, user, {
    ...(target
      ? m.replacementOptions(user, plan, target, all)
      : { used: plan?.recipe_ids || [], store: plan?.store }),
    goal,
    servings,
    max_minutes: max,
    history,
  });
  if (!candidates.length)
    return dialog(
      "I couldn't find a matching dinner. Try a different ingredient or more time. Your plan is unchanged.",
    );
  const result = candidates.slice(0, 3).map((x) => ({
    id: x.recipe.id,
    reasons: x.reasons,
    missing_cents: x.facts.missing_cents,
    servings,
  }));
  return requests.stamp(
    {
      action: target ? "swap" : "suggest",
      entry_id: target?.id,
      version: plan?.version,
      message: target
        ? "Pick a replacement for " +
          current.name +
          " on " +
          target.date +
          ". Your shopping list and any linked leftovers will update together."
        : "These ideas fit your saved settings. Choose one to see ingredients and steps.",
      recipes: target
        ? requests.previewChanges(user, plan, target, result, all)
        : result,
    },
    user,
    plan,
  );
}
module.exports = { local };
