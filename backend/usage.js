const { getPool } = require("./db");
const { InputError } = require("./meal-domain");

function limit(raw, fallback, maximum) {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw) || Number(raw) > maximum) return 0;
  return Number(raw);
}
function limits(env = process.env) {
  return {
    user: limit(env.ASSISTANT_DAILY_LIMIT, 20, 200),
    service: limit(env.ASSISTANT_SERVICE_DAILY_LIMIT, 100, 100000),
  };
}

async function transaction(work) {
  const db = await getPool().getConnection();
  try {
    await db.beginTransaction();
    const value = await work(db);
    await db.commit();
    return value;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

// Reserve **before** network I/O. The shared UTC day row serializes admissions
// across processes, account deletion, model changes and both features. A denied
// call rolls back both increments. No open SQL transaction waits on a provider.
async function reserve(id, feature, simulated = false) {
  const model = (process.env.OPENAI_MODEL || "gpt-4.1-mini-2025-04-14").trim();
  const cap = limits();
  if (
    !/^[A-Za-z0-9._:-]{1,128}$/.test(model) ||
    !["swap", "bowl"].includes(feature)
  )
    throw new InputError(
      "AI configuration is unavailable. Use the local kitchen tools.",
      503,
    );
  const simulation = Number(simulated);
  const { daily, personal } = await transaction(async (db) => {
    const [[{ day }]] = await db.query(
      "SELECT DATE_FORMAT(UTC_DATE(),'%Y-%m-%d') AS day",
    );
    const daily = [day, simulation, model, feature],
      personal = [id, day, model];
    await db.execute(
      "INSERT INTO assistant_days(day,simulated) VALUES (?,?) ON DUPLICATE KEY UPDATE attempts=attempts",
      [day, simulation],
    );
    const [result] = await db.execute(
      "UPDATE assistant_days SET attempts=attempts+1 WHERE day=? AND simulated=? AND attempts<?",
      [day, simulation, cap.service],
    );
    if (!result.affectedRows)
      throw new InputError(
        "AI calls are paused for today. The local kitchen tools are still available.",
        429,
      );
    const [usage] = await db.execute(
      "SELECT requests FROM assistant_usage WHERE user_id=? AND day=? FOR UPDATE",
      [id, day],
    );
    if (usage.reduce((n, row) => n + row.requests, 0) >= cap.user)
      throw new InputError(
        "Daily AI limit reached. Use the local kitchen tools or try again tomorrow.",
        429,
      );
    await db.execute(
      "INSERT INTO assistant_usage(user_id,day,model,requests) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE requests=requests+1",
      personal,
    );
    await db.execute(
      "INSERT INTO assistant_totals(day,simulated,model,feature,requests) VALUES (?,?,?,?,1) ON DUPLICATE KEY UPDATE requests=requests+1",
      daily,
    );
    return { daily, personal };
  });
  let recorded = false;
  return {
    model,
    onUsage: async (usage) => {
      const input = usage?.input_tokens,
        output = usage?.output_tokens,
        cached = usage?.input_tokens_details?.cached_tokens ?? 0;
      if (
        recorded ||
        [input, output, cached].some(
          (v) => !Number.isSafeInteger(v) || v < 0 || v > 10000000,
        ) ||
        cached > input
      )
        return;
      recorded = true;
      await transaction(async (db) => {
        await db.execute(
          "UPDATE assistant_usage SET measured=measured+1,input_tokens=input_tokens+?,output_tokens=output_tokens+? WHERE user_id=? AND day=? AND model=?",
          [input, output, ...personal],
        );
        await db.execute(
          "UPDATE assistant_totals SET measured=measured+1,input_tokens=input_tokens+?,cached_tokens=cached_tokens+?,output_tokens=output_tokens+? WHERE day=? AND simulated=? AND model=? AND feature=?",
          [input, cached, output, ...daily],
        );
      });
    },
  };
}

// Rates are supplied by the operator in USD per million tokens, keyed by the
// precise model ID. No default dollar figure or implied cost for missing data.
function summarize(rows, rates = {}) {
  return rows.map((row) => {
    const { model, feature } = row;
    const [attempts, measured, input, cached, output] = [
      "requests",
      "measured",
      "input_tokens",
      "cached_tokens",
      "output_tokens",
    ].map((key) => Number(row[key]));
    const rate = Object.hasOwn(rates, model) ? rates[model] : null;
    const valid = [
      rate?.input,
      rate?.output,
      ...(cached ? [rate?.cached] : []),
    ].every(
      (n) =>
        typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 1000000,
    );
    const partial =
      valid && measured > 0
        ? ((input - cached) * rate.input +
            (cached ? cached * rate.cached : 0) +
            output * rate.output) /
          1e6
        : null;
    return {
      model,
      feature,
      attempts,
      measured,
      unmeasured: attempts - measured,
      input,
      cached,
      output,
      estimated_measured_usd:
        partial === null ? null : Number(partial.toFixed(9)),
    };
  });
}
async function report(days, rates, simulated = false) {
  if (!Number.isInteger(days) || days < 1 || days > 90)
    throw new Error("Choose between 1 and 90 days.");
  const [rows] = await getPool().execute(
    "SELECT model, feature, SUM(requests) AS requests, SUM(measured) AS measured, SUM(input_tokens) AS input_tokens, SUM(cached_tokens) AS cached_tokens, SUM(output_tokens) AS output_tokens FROM assistant_totals WHERE day >= DATE_SUB(UTC_DATE(), INTERVAL ? DAY) AND simulated=? GROUP BY model, feature ORDER BY model, feature",
    [days - 1, Number(simulated)],
  );
  return summarize(rows, rates);
}
module.exports = { reserve, limits, summarize, report };
