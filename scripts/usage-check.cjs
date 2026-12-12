// Only touches simulated counters on the disposable loopback database. No API call.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { getPool } = require("../backend/db");
const { reserve, report } = require("../backend/usage");
assert.equal(process.env.DB_NAME, "mychef_local");
assert(["127.0.0.1", "localhost"].includes(process.env.DB_HOST));
const db = getPool();
const ids = Array.from({ length: 4 }, () => randomUUID());
const model = "usage-check-" + randomUUID();
process.env.OPENAI_MODEL = model;
async function verify() {
  try {
    for (const id of ids)
      await db.execute(
        "INSERT INTO users(id,username,password,dietary_preferences,dietary_restrictions,pantry,favorites,shopping_list_items,meal_plans,meal_history) VALUES (?,?,'disabled','[]','[]','[]','[]','[]','[]','[]')",
        [id, "checks-" + id],
      );
    const [[day]] = await db.query(
      "SELECT attempts FROM assistant_days WHERE day=UTC_DATE() AND simulated=1",
    );
    process.env.ASSISTANT_SERVICE_DAILY_LIMIT = String(
      (day?.attempts ?? 0) + 3,
    );
    process.env.ASSISTANT_DAILY_LIMIT = "1";
    const first = await reserve(ids[0], "swap", true);
    await Promise.all([
      first.onUsage({
        input_tokens: 100,
        output_tokens: 20,
        input_tokens_details: { cached_tokens: 60 },
      }),
      first.onUsage({ input_tokens: 100, output_tokens: 20 }),
    ]);
    process.env.OPENAI_MODEL = model + "-second";
    await assert.rejects(reserve(ids[0], "bowl", true), { status: 429 });
    process.env.OPENAI_MODEL = model;
    const results = await Promise.allSettled(
      ids.slice(1).map((id) => reserve(id, "bowl", true)),
    );
    const ok = results.filter((x) => x.status === "fulfilled");
    assert.equal(ok.length, 2);
    assert.equal(
      results.find((x) => x.status === "rejected").reason.status,
      429,
    );
    await ok[0].value.onUsage({ input_tokens: 20, output_tokens: 6 });
    await ok[1].value.onUsage({ input_tokens: -1, output_tokens: 7 });
    const rates = { [model]: { input: 2, cached: 1, output: 4 } };
    const rows = (await report(1, rates, true)).filter(
      (r) => r.model === model,
    );
    assert.equal(rows.length, 2);
    const swap = rows.find((r) => r.feature === "swap"),
      bowl = rows.find((r) => r.feature === "bowl");
    assert.equal(swap.estimated_measured_usd, 0.00022);
    assert.equal(swap.measured, 1);
    assert.equal(bowl.attempts, 2);
    assert.equal(bowl.unmeasured, 1);
    assert.equal(
      (await report(1, rates)).some((r) => r.model === model),
      false,
    );
    await db.execute("DELETE FROM users WHERE id=?", [ids[0]]);
    process.env.ASSISTANT_DAILY_LIMIT = "5";
    await assert.rejects(reserve(ids[1], "swap", true), { status: 429 });
    assert.deepEqual(
      (await report(1, rates, true)).filter((r) => r.model === model),
      rows,
    );
    assert.equal(
      (
        await db.execute("SELECT * FROM assistant_usage WHERE user_id=?", [
          ids[0],
        ])
      )[0].length,
      0,
    );
    console.log(
      "PASS: simulated concurrent usage caps across accounts, models and features, deletion, missing usage and rate estimates.",
    );
  } finally {
    for (const id of ids)
      await db.execute("DELETE FROM users WHERE id=?", [id]);
    await db.execute(
      "DELETE FROM assistant_totals WHERE simulated=1 AND model IN (?,?)",
      [model, model + "-second"],
    );
    await db.end();
  }
}
verify().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
