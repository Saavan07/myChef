// Parse a short list locally. Recognize only measured, known foods. Preview
// every conversion, then apply the entire list against the same stock revision.
const { createHash } = require("node:crypto");
const d = require("./meal-domain");
const k = require("./kitchen-domain");
const foods = require("./foods.json");

function parse(line, index) {
  const raw = line.toLowerCase().trim().replace(/\s+/g, " ");
  const fail = () => {
    throw new d.InputError(
      "Check item " +
        (index + 1) +
        ". Use a measured ingredient like '2 cups rice' or '4 eggs'. Add other items individually.",
    );
  };
  const match = raw.match(
    /^(?:(\d{1,5}) )?(\d{1,5}\/\d{1,3}|\d{1,5}(?:\.\d{1,3})?|\.\d{1,3})\s+(.+)$/,
  );
  if (!match || (match[1] && !match[2].includes("/"))) fail();
  const [n, den = 1] = match[2].split("/").map(Number);
  if (!den || (match[1] && n >= den)) fail();
  const value = Number(match[1] || 0) + n / den;
  if (!Number.isFinite(value) || value < 0.001 || value > 100000) fail();
  const parts = match[3].split(" ");
  const measure = d.normalizeUnit(parts[0]);
  const measured = Object.hasOwn(d.units, measure);
  const name = d.normalizeName(
    measured ? parts.slice(1).join(" ").replace(/^of /, "") : match[3],
  );
  if (!Object.hasOwn(foods, name)) fail();
  const expected = foods[name].unit;
  const unit = measured ? measure : "count";
  if (d.units[expected][0] !== d.units[unit][0]) {
    throw new d.InputError(
      "Item " +
        (index + 1) +
        " needs " +
        (expected === "count" ? "a count" : "a unit like " + expected) +
        " for " +
        name +
        ". Use the unit in the recipe so it counts toward your list.",
    );
  }
  return d.ingredient({ name, unit, quantity: d.round(value) });
}

function mark(pantry, key, value) {
  const row = pantry.find(
    (i) => d.ingredientKey(i) === key && i.quantity != null,
  );
  if (!row || typeof value !== "boolean")
    throw new d.InputError("Choose an ingredient to use first.");
  if (value) row.use_first = true;
  else delete row.use_first;
}

function update(user, action, payload) {
  k.checkPantry(user, payload.pantry_revision);
  if (typeof payload.text !== "string" || payload.text.length > 2200)
    throw new d.InputError("Enter a short list, one measured food per line.");
  const items = payload.text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length || items.length > 40)
    throw new d.InputError("Add 1 to 40 foods at once.");
  let pantry = structuredClone(user.pantry);
  const totals = new Map();
  items.map(parse).forEach((i) => {
    const key = d.ingredientKey(i),
      prior = totals.get(key);
    if (prior)
      prior.quantity = d.round(
        prior.quantity +
          (i.quantity * d.units[i.unit][1]) / d.units[prior.unit][1],
      );
    else totals.set(key, i);
  });

  const rows = [...totals].map(([key, item]) => {
    pantry = d.addPantry(pantry, item);
    const result = pantry.find((i) => d.ingredientKey(i) === key);
    return {
      key,
      ...item,
      after: result.quantity,
      after_unit: result.unit,
      use_first: !!result.use_first,
    };
  });
  if (pantry.length > 200 || pantry.some((i) => i.quantity > 100000))
    throw new d.InputError(
      "This list would exceed the pantry limit. Check the quantities or remove old entries.",
    );
  const preview_id = createHash("sha256")
    .update(JSON.stringify([payload.pantry_revision, rows]))
    .digest("hex");
  if (action === "preview") return { rows, preview_id };
  if (action !== "stock" || payload.preview_id !== preview_id)
    throw new d.InputError(
      "Review the amounts again before adding these items.",
      409,
    );
  const first = payload.use_first;
  if (
    !Array.isArray(first) ||
    first.length > rows.length ||
    first.some((key) => !totals.has(key))
  )
    throw new d.InputError("Choose from the items in this list.");
  for (const row of rows) mark(pantry, row.key, first.includes(row.key));
  user.pantry = pantry;
  return k.pantryResult(user);
}
module.exports = { update };
