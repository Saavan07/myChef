const d = require("./meal-domain");
const { generate } = require("./market");
function sample(date, all) {
  const pantry = [];
  for (const [name, quantity, unit] of [
    ["rice", 1, "cup"],
    ["olive oil", 3, "tbsp"],
    ["salt", 2, "tsp"],
    ["garlic", 4, "clove"],
    ["spinach", 2, "cup"],
  ])
    d.addPantry(pantry, { name, quantity, unit });
  const user = {
    pantry,
    meal_plans: [],
    favorites: ["n02", "d6", "n11"],
    dietary_preferences: [],
    dietary_restrictions: [],
    kitchen: { prices: [] },
  };
  const plan = generate(
    {
      start_date: date,
      servings: 2,
      days: 5,
      max_minutes: 35,
      leftovers: false,
      recipe_ids: ["n01", "n02", "d6", "n11", "r4"],
    },
    user,
    all,
  );
  return { pantry, favorites: user.favorites, meal_plans: [plan] };
}
module.exports = { sample };
