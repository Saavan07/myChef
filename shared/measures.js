// Presentation only. Keep numeric amounts and units for arithmetic, receipts and edits.
const units = {
  cup: "cup",
  tbsp: "tablespoon",
  tsp: "teaspoon",
  slice: "slice",
  can: "can",
  clove: "clove",
  oz: "ounce",
  lb: "pound",
  g: "gram",
  kg: "kilogram",
  ml: "milliliter",
  l: "liter",
};
const names = {
  2: "half",
  3: "third",
  4: "quarter",
  6: "sixth",
  8: "eighth",
  12: "twelfth",
  16: "sixteenth",
};
const countable = new Set([
  "egg",
  "banana",
  "carrot",
  "onion",
  "cucumber",
  "tortilla",
  "avocado",
  "bell pepper",
  "corn tortilla",
  "corn taco shell",
]);
function kitchenNumber(value, unit, aloud = false) {
  if (
    [
      "cup",
      "tbsp",
      "tsp",
      "count",
      "slice",
      "clove",
      "can",
      "oz",
      "lb",
    ].includes(unit)
  ) {
    const whole = Math.floor(value);
    const part = value - whole;
    for (const den of [2, 3, 4, 6, 8, 12, 16]) {
      const n = Math.round(part * den);
      if (n <= 0 || n >= den || Math.abs(part - n / den) >= 0.000001) continue;
      if (aloud)
        return (
          (whole ? whole + " and " : "") +
          (n === 1 ? "one" : n) +
          " " +
          names[den] +
          (n === 1 ? "" : "s")
        );
      return (whole ? whole + " " : "") + n + "/" + den;
    }
  }
  return Number(value.toFixed(value > 0 && value < 0.001 ? 6 : 3)).toString();
}
function measure(item, multiplier = 1, aloud = false) {
  const q = item.quantity * multiplier;
  const number = kitchenNumber(q, item.unit, aloud);
  if (item.unit === "count") return number;
  const unit = aloud ? units[item.unit] || item.unit : item.unit;
  const plural =
    (aloud || ["cup", "slice", "can", "clove"].includes(unit)) && q > 1;
  if (
    aloud &&
    q > 0 &&
    q < 1 &&
    /\b(?:half|thirds?|quarters?|sixths?|eighths?|twelfths?|sixteenths?)$/.test(
      number,
    )
  ) {
    return number + (/^[aeiou]/i.test(unit) ? " of an " : " of a ") + unit;
  }
  return number + " " + unit + (plural ? "s" : "");
}
function formatItem(item, aloud = false) {
  const { unit, name, quantity } = item;
  // Callers often pass formatItem directly to Array.map. Its index is not a speech flag.
  const spoken = aloud === true;
  const value = measure(item, 1, spoken);
  if (unit === "count") {
    if (spoken && quantity < 1 && quantity > 0)
      return value + (/^[aeiou]/i.test(name) ? " of an " : " of a ") + name;
    const plural =
      name === "sweet potato" || name === "tomato"
        ? name + "es"
        : countable.has(name)
          ? name + "s"
          : name;
    return value + " " + (quantity > 1 ? plural : name);
  }
  const link =
    spoken || ["slice", "can", "clove", "cup", "tbsp", "tsp"].includes(unit);
  return value + (link ? " of " : " ") + name;
}
module.exports = { kitchenNumber, measure, formatItem };
