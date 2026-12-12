const test = require("node:test");
const assert = require("node:assert/strict");
const { limits, summarize } = require("../backend/usage");
const provider = require("../backend/assistant-provider");

test("invalid or zero daily limits disable AI, missing values use the documented defaults", () => {
  assert.deepEqual(limits({}), { user: 20, service: 100 });
  for (const raw of ["", "-1", "0", "1.5", "one", "999999", "  "])
    assert.deepEqual(
      limits({
        ASSISTANT_DAILY_LIMIT: raw,
        ASSISTANT_SERVICE_DAILY_LIMIT: raw,
      }),
      { user: 0, service: 0 },
    );
  assert.deepEqual(
    limits({ ASSISTANT_DAILY_LIMIT: "7", ASSISTANT_SERVICE_DAILY_LIMIT: "34" }),
    { user: 7, service: 34 },
  );
});

test("estimates count cached input only once and stay unknown without the applicable rates", () => {
  const row = {
    feature: "swap",
    model: "sample",
    requests: "4",
    measured: "3",
    input_tokens: "1500",
    cached_tokens: "300",
    output_tokens: "180",
  };
  const rates = { input: 5, cached: 1, output: 2 };
  const estimate = (r = {}, value = row) =>
    summarize([value], { sample: r })[0];
  for (const invalid of [
    {},
    { input: 5, output: 4 },
    { ...rates, input: "1" },
    { ...rates, cached: -1 },
  ])
    assert.equal(estimate(invalid).estimated_measured_usd, null);
  assert.equal(estimate(rates).estimated_measured_usd, 0.00666);
  assert.equal(estimate(rates).unmeasured, 1);
  assert.equal(
    estimate(rates, { ...row, measured: 0 }).estimated_measured_usd,
    null,
  );
  assert.equal(
    estimate({ input: 1, output: 1 }, { ...row, cached_tokens: 0 })
      .estimated_measured_usd,
    0.00168,
  );
  assert.deepEqual(summarize([], {}), []);
});

test("oversize context fails before contacting the provider", async () => {
  let called = false;
  await assert.rejects(
    provider.interpret({ foods: "x".repeat(32768) }, [], {
      apiKey: "test-only",
      fetchImpl: () => {
        called = true;
      },
    }),
    { status: 422 },
  );
  assert.equal(called, false);
});
