const { getPool } = require("../backend/db");
const { limits, report } = require("../backend/usage");
async function main() {
  const days = Number(process.argv[2] ?? 30);
  let rates = {};
  try {
    rates = JSON.parse(process.env.ASSISTANT_RATES_JSON || "{}");
    if (!rates || typeof rates !== "object" || Array.isArray(rates))
      throw Error();
  } catch {
    throw new Error(
      "Set ASSISTANT_RATES_JSON to a JSON object keyed by model.",
    );
  }
  const rows = await report(days, rates);
  console.log(
    JSON.stringify(
      {
        days_including_today_utc: days,
        daily_attempt_limits: limits(),
        notes:
          "Real requests only. Estimates cover measured tokens at supplied rates. Missing usage, other fees and pricing changes require reconciliation with provider invoices.",
        rows,
      },
      null,
      2,
    ),
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => getPool().end());
