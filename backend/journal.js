const d = require("./meal-domain");

function active(user) {
  return user.meal_plans.flatMap((plan) =>
    (plan.entries || []).flatMap((entry) => {
      const completion = plan.completions?.[entry.id];
      return completion
        ? [{ ...completion, date: entry.date, plan_id: plan.id }]
        : [];
    }),
  );
}
async function history(user, db, { complete = false } = {}) {
  const [rows] = await db.execute(
    "SELECT record FROM meal_archive WHERE user_id=? ORDER BY recorded_at DESC" +
      (complete ? "" : " LIMIT 500"),
    [user.id],
  );
  const [photos] = await db.execute(
    "SELECT entry_id,revision FROM meal_photos WHERE user_id=?",
    [user.id],
  );
  const images = new Map(photos.map((r) => [r.entry_id, r.revision]));
  return [...active(user), ...rows.map((r) => ({ ...r.record, plan_id: null }))]
    .map((r) => ({ ...r, photo: images.get(r.entry_id) || null }))
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
}
async function archive(user, plan, db) {
  for (const event of active({ ...user, meal_plans: [plan] })) {
    await db.execute(
      "INSERT INTO meal_archive (entry_id,user_id,record,recorded_at) VALUES (?,?,?,?)",
      [
        event.entry_id,
        user.id,
        JSON.stringify({ ...event, plan_id: null }),
        new Date(event.recorded_at),
      ],
    );
  }
  await db.execute(
    "DELETE FROM kitchen_shares WHERE owner_id=? AND plan_id=? AND kind='shopping'",
    [user.id, plan.id],
  );
}
function destination(user, payload, recipe, all) {
  const plan = d.planFrom(user, payload.plan_id);
  const target = plan.entries.find((e) => e.id === payload.entry_id);
  if (!target) throw new d.InputError("Choose a dinner to replace.", 404);
  const date = payload.local_date;
  if (date && target.date < d.dateString(date).toISOString().slice(0, 10))
    throw new d.InputError("Choose today or a later cooking day.", 422);
  if (
    plan.entries.some(
      (e) => e.source_entry_id === target.id && plan.completions?.[e.id],
    )
  )
    throw new d.InputError("This batch has already been served.", 409);
  if (target.recipe_id === recipe.id)
    throw new d.InputError("This recipe is already planned on that day.", 409);
  d.swapPlan(
    plan,
    { version: payload.version, entry_id: target.id, new_recipe_id: recipe.id },
    user,
    all,
  );
  plan.checked = [];
  return plan;
}
module.exports = { active, history, archive, destination };
