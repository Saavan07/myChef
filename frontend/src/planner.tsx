import { food } from "./api";
import { planCode } from "./cards";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  CalendarDays,
  RefreshCw,
  Lock,
  LockOpen,
  ArrowLeftRight,
  Share2,
  ShoppingBasket,
  Trash2,
  Check,
  Clock3,
  ArrowRight,
  Send,
  SlidersHorizontal,
  MessageCircle,
  ChevronRight,
  Users,
} from "lucide-react";
import { api } from "./api";
import {
  Choice,
  Empty,
  Row,
  Sheet,
  Stepper,
  Submit,
  useSigned,
} from "./context";
import {
  day,
  today,
  goals,
  title,
  money,
  type Plan,
  type Entry,
  type Recipe,
  type Journal,
  type Modal,
  type WeekPreview,
  type ShoppingChange,
  type Suggestion,
} from "./model";
const weekday = (value: string) => day(value, { weekday: "long" });
const dateLabel = (value: string) =>
  day(value, { weekday: "short", month: "short", day: "numeric" });
const toggle = (arr: string[], value: string) =>
  arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value];
function WeekOverview({ plan }: { plan: Plan }) {
  const { kitchen } = useSigned();
  const o = plan.overview;
  if (!o) return null;
  const n = o.average;
  return (
    <section className="inset">
      <h3>Week at a glance</h3>
      <p>
        {o.batches} {o.batches === 1 ? "cook night" : "cook nights"}
        {o.reheats
          ? " / " + o.reheats + (o.reheats === 1 ? " reheat" : " reheats")
          : ""}
        {o.cooking_minutes != null &&
          " / about " + o.cooking_minutes + " min of cooking"}
      </p>
      {n && (
        <>
          <p>
            <b>Average dinner per person</b>
          </p>
          <div className="nutrition week-macros">
            <div>
              <b>{n.kcal}</b>
              <small>kcal</small>
            </div>
            <div>
              <b>{n.protein} g</b>
              <small>protein</small>
            </div>
            <div>
              <b>{n.carbs} g</b>
              <small>carbs</small>
            </div>
            <div>
              <b>{n.fat} g</b>
              <small>fat</small>
            </div>
          </div>
          <small>
            {n.fiber != null
              ? "About " + n.fiber + " g fiber per dinner. "
              : ""}
            Estimates exclude time spent reheating.
          </small>
          <details className="nightly">
            <summary>By dinner</summary>
            {plan.entries.map((e) => {
              const r = kitchen.recipes.find((d) => d.id === e.recipe_id);
              if (!r?.nutrition) return null;
              return (
                <div key={e.id}>
                  <b>{dateLabel(e.date)}</b> /{" "}
                  {e.kind === "cook" ? r.prep_time_minutes + " min" : "Reheat"}
                  <small>{r.name}</small>
                  <small>
                    {r.nutrition.kcal} kcal / {r.nutrition.protein} g protein
                  </small>
                </div>
              );
            })}
          </details>
        </>
      )}
    </section>
  );
}
export function PlanPicker() {
  const { kitchen: k, run, refresh, busy } = useSigned();
  return (
    <div className="plan-picker">
      <select
        aria-label="Selected plan"
        value={k.plan?.id || ""}
        onChange={(e) => void run(() => refresh(e.target.value))}
        disabled={busy}
      >
        {k.plans
          .slice()
          .reverse()
          .map((p, index) => (
            <option value={p.id} key={p.id}>
              {day(p.start_date, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}{" "}
              / {p.count} {p.count === 1 ? "dinner" : "dinners"} / {p.servings}{" "}
              {p.servings === 1 ? "person" : "people"}
              {k.plans.filter((x) => x.start_date === p.start_date).length > 1
                ? " (#" + (k.plans.length - index) + ")"
                : ""}
            </option>
          ))}
      </select>
      <button
        className="icon"
        aria-label="Reload plan"
        disabled={busy}
        onClick={() => void run(() => refresh())}
      >
        <RefreshCw />
      </button>
    </div>
  );
}
export function Planner() {
  const {
    kitchen: k,
    recipe,
    go,
    open,
    save,
    path,
    planPath,
    busy,
  } = useSigned();
  const p = k.plan;
  return (
    <div className="page-stack">
      {p ? (
        <>
          <div className="toolbar">
            <PlanPicker />
            <div className="actions">
              <button
                className="secondary"
                onClick={() => open({ kind: "manage" })}
              >
                <SlidersHorizontal />
                Manage
              </button>
              {!k.guest && (
                <button
                  className="secondary"
                  onClick={() => open({ kind: "share", type: "plan", plan: p })}
                >
                  <Share2 />
                  Share
                </button>
              )}
              <button
                className="primary"
                onClick={() => open({ kind: "planner" })}
              >
                <Plus />
                New plan
              </button>
            </div>
          </div>
          <div className="plan-overview">
            <div className="inline">
              <Users />
              {p.servings} {p.servings === 1 ? "person" : "people"}
            </div>
            <div className="inline">
              <Clock3 />
              Up to {p.max_minutes} min
            </div>
            <span>
              {Object.keys(p.completions || {}).length} of {p.entries.length}{" "}
              served
            </span>
            <button className="link" onClick={() => go("Shopping")}>
              <ShoppingBasket />
              {k.list?.estimate && !k.list.estimate.unpriced
                ? money(k.list.estimate.cents) + " to buy"
                : "Shopping list"}
              <ArrowRight />
            </button>
          </div>
          {p.filters && (
            <div className="inline">
              <small>
                <b>For this plan only</b> /{" "}
                {[
                  ...p.filters.dietary_preferences,
                  ...p.filters.dietary_restrictions.map((v) => "no " + v),
                ].join(", ")}
              </small>
            </div>
          )}
          {k.list?.warnings.length ? (
            <div className="warning">
              {k.list.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          ) : null}
          <div className="plan-columns">
            <section className="plan-days">
              {p.entries.map((e) => {
                const r = recipe(e.recipe_id);
                const done = p.completions?.[e.id];
                const leftover = e.kind === "leftover",
                  source = p.entries.find((x) => x.id === e.source_entry_id);
                const fits =
                  r &&
                  r.eligible &&
                  r.fits_plan !== false &&
                  r.prep_time_minutes <= p.max_minutes;
                const warning = p.leftover_warnings?.[e.id];
                const started = p.progress?.[e.id];
                return (
                  <article
                    className={
                      "plan-row" + (e.date === today() ? " today" : "")
                    }
                    key={e.id}
                  >
                    <div className="plan-date">
                      <b>{e.date === today() ? "Today" : weekday(e.date)}</b>
                      <span>{day(e.date)}</span>
                    </div>
                    <button
                      className="plan-dish"
                      disabled={!r}
                      onClick={() => r && open({ kind: "recipe", recipe: r })}
                    >
                      {r && (
                        <img className="thumb" src={food(r.image)} alt="" />
                      )}
                      <span>
                        {r?.name ?? "Unavailable"}
                        <small>
                          {done
                            ? "Served"
                            : leftover
                              ? "Leftovers from " +
                                (source ? weekday(source.date) : "earlier")
                              : !fits
                                ? "Outside your settings"
                                : r?.prep_time_minutes +
                                  " min / " +
                                  e.servings +
                                  (e.servings === 1
                                    ? " serving"
                                    : " servings") +
                                  (e.servings > p.servings
                                    ? " including leftovers"
                                    : "")}
                        </small>
                        {!done &&
                          !leftover &&
                          !!r?.experience?.minutes &&
                          r.experience.minutes > p.max_minutes && (
                            <small>{r.experience.note}</small>
                          )}
                      </span>
                    </button>
                    <div className="plan-controls">
                      {!done && !leftover && (
                        <>
                          <button
                            className="icon"
                            aria-label={
                              (e.locked ? "Unlock " : "Keep ") + weekday(e.date)
                            }
                            title={
                              e.locked ? "Unlock dinner" : "Keep this dinner"
                            }
                            onClick={() =>
                              save(
                                planPath,
                                "PATCH",
                                {
                                  version: p.version,
                                  action: "lock",
                                  entry_id: e.id,
                                  locked: !e.locked,
                                },
                                e.locked
                                  ? "Dinner unlocked."
                                  : "Dinner kept for replanning.",
                              )
                            }
                            disabled={busy}
                          >
                            {e.locked ? <Lock /> : <LockOpen />}
                          </button>
                          <button
                            className="icon"
                            aria-label={"Swap " + weekday(e.date)}
                            title="Swap dinner"
                            onClick={() => open({ kind: "swap", entry: e })}
                            disabled={e.locked || busy}
                          >
                            <ArrowLeftRight />
                          </button>
                        </>
                      )}
                      {leftover &&
                        !done &&
                        source &&
                        (p.completions?.[source.id] ||
                          (!source.locked && !p.progress?.[source.id])) && (
                          <button
                            type="button"
                            className="secondary"
                            disabled={busy}
                            onClick={() => open({ kind: "swap", entry: e })}
                          >
                            Cook fresh
                          </button>
                        )}
                      <button
                        className={done ? "done-btn" : "secondary"}
                        onClick={() => open({ kind: "cook", entry: e })}
                        disabled={
                          !done &&
                          (!fits ||
                            !!warning ||
                            (leftover &&
                              !!source &&
                              !p.completions?.[source.id]))
                        }
                      >
                        {done ? (
                          <>
                            <Check />
                            Served
                          </>
                        ) : leftover ? (
                          "Reheat"
                        ) : started ? (
                          "Resume"
                        ) : (
                          "Cook"
                        )}
                      </button>
                    </div>
                    {warning && <small className="spanning">{warning}</small>}
                    {leftover && source && !p.completions?.[source.id] && (
                      <small className="spanning">
                        Finish {weekday(source.date)} first to serve this
                        portion.
                      </small>
                    )}
                  </article>
                );
              })}
            </section>
            <div className="stack side-blocks">
              <section className="dark-card">
                <MessageCircle />
                <h3>Change of plans?</h3>
                <p>
                  Ask for a faster dinner, find a way to use up spinach, or
                  check what you need to buy.
                </p>
                <button
                  className="hero-btn"
                  onClick={() => open({ kind: "helper" })}
                >
                  Ask myChef <ArrowRight />
                </button>
              </section>
              <WeekOverview plan={p} />
              <section className="inset">
                <h3>Plan settings</h3>
                <p>
                  {goals[p.goal || "balanced"]} / {p.store || "Example prices"}
                </p>
                {p.budget_cents != null && (
                  <p>Grocery target of {money(p.budget_cents)}</p>
                )}
                <p>
                  {[
                    ...k.dietary_preferences,
                    ...k.dietary_restrictions.map((s) => "No " + s),
                  ]
                    .map(title)
                    .join(", ") || "No saved restrictions"}
                </p>
                <button
                  className="link"
                  onClick={() => open({ kind: "settings" })}
                >
                  Dietary preferences
                  <ChevronRight />
                </button>
              </section>
              <button
                className="secondary"
                onClick={() =>
                  open({
                    kind: "shareCode",
                    code: planCode(p),
                    title: "My dinner plan",
                  })
                }
              >
                <Share2 />
                Share a plan code
              </button>
              <button
                className="secondary"
                onClick={() =>
                  save(
                    planPath,
                    "PATCH",
                    { version: p.version, action: "replan" },
                    "Replanned dinners. Kept locked and started meals.",
                  )
                }
                disabled={
                  busy ||
                  p.entries.every(
                    (e) =>
                      e.kind === "leftover" ||
                      e.locked ||
                      p.progress?.[e.id] ||
                      p.completions?.[e.id],
                  )
                }
              >
                <RefreshCw />
                Replan unlocked meals
              </button>
              {p.entries.some(
                (e) => p.progress?.[e.id] && !p.completions?.[e.id],
              ) && <small>Meals in progress stay in place.</small>}
            </div>
          </div>
        </>
      ) : (
        <Empty
          icon={<CalendarDays />}
          heading="Start with a dinner"
          action={
            <div className="actions">
              <button
                className="primary"
                onClick={() => open({ kind: "planner" })}
              >
                Plan dinners
              </button>
              <button className="secondary" onClick={() => go("Recipes")}>
                Browse recipes
              </button>
            </div>
          }
        >
          Choose a start date and number of people. Save meals you want to keep
          and change the rest anytime.
        </Empty>
      )}
      {k.legacy.length > 0 && (
        <details className="inset">
          <summary>Older plans</summary>
          {k.legacy.map((item) => (
            <div className="between" key={item.id}>
              <p>{item.count} meals without measured portions</p>
              <button
                className="link"
                onClick={() => {
                  if (confirm("Remove this older plan?"))
                    save(path + "/meal-plans/" + item.id, "DELETE");
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
export function PlanForm({
  initial,
  again,
  draft,
}: {
  initial?: Recipe;
  again?: Journal;
  draft?: Extract<Modal, { kind: "planner" }>["draft"];
}) {
  const {
    kitchen: k,
    catalog,
    path,
    open,
    replace,
    run,
    go,
    refresh,
    notify,
  } = useSigned();
  const [days, setDays] = useState(draft?.days ?? (initial ? 1 : 5)),
    [servings, setServings] = useState(
      draft?.servings ?? k.plan?.servings ?? 2,
    ),
    [max, limit] = useState(
      draft?.max ?? Math.max(30, initial?.prep_time_minutes || 0),
    ),
    [left, leftovers] = useState(draft?.left ?? false),
    [nights, setNights] = useState(draft?.nights ?? [1, 3, 5]);
  const reserved = left ? nights.filter((n) => n < days) : [];
  const pattern = Array.from({ length: days }, (_, i) =>
    reserved.includes(i) ? "l" : "c",
  ).join("");
  const [start, date] = useState(draft?.start ?? today()),
    [goal, choose] = useState(draft?.goal ?? "balanced"),
    [cuisines, pick] = useState<string[]>(draft?.cuisines ?? []),
    [store, setStore] = useState(draft?.store ?? ""),
    [budget, budgetTo] = useState(draft?.budget ?? "");
  const stores = [...new Set(k.prices.map((p) => p.store))];
  function plan() {
    void run(
      async () => {
        if (
          initial?.custom &&
          !again &&
          !k.recipes.some((r) => r.id === initial.id && !r.shared_only)
        )
          await api(path + "/studio/save", "POST", { recipe_id: initial.id });
        const payload = {
          start_date: start,
          days,
          servings,
          max_minutes: max,
          leftovers: reserved.length > 0,
          pattern,
          goal,
          cuisines,
          store: store || null,
          budget_cents: budget ? Math.round(Number(budget) * 100) : null,
          recipe_id: initial?.id,
          local_date: today(),
        };
        const result = await api<Plan>(
          path +
            (again
              ? "/history/" + again.entry_id + "/again"
              : "/meal-plan/generate"),
          "POST",
          payload,
        );
        await refresh(result.id);
      },
      () => {
        go("Planner");
        notify("Dinner plan saved. Your shopping list is ready.");
      },
    );
  }
  const prefs = [
    ...k.dietary_preferences,
    ...k.dietary_restrictions.map((s) => "No " + s),
  ]
    .map(title)
    .join(", ");
  return (
    <Sheet
      title={
        again ? "Cook again" : initial ? "Plan a dinner" : "Plan your week"
      }
    >
      {initial && (
        <div className="recipe-summary">
          <img className="thumb" src={food(initial.image)} alt="" />
          <div>
            <b>{initial.name}</b>
            <small>First dinner / {initial.prep_time_minutes} minutes</small>
          </div>
        </div>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          plan();
        }}
      >
        <div className="two">
          <label>
            Start date
            <input
              required
              type="date"
              value={start}
              min={again ? today() : "2000-01-01"}
              max="2099-12-25"
              onChange={(e) => date(e.target.value)}
            />
          </label>
          <label>
            Time per dinner
            <select value={max} onChange={(e) => limit(+e.target.value)}>
              {[
                ...new Set([
                  15,
                  20,
                  25,
                  30,
                  35,
                  40,
                  45,
                  60,
                  90,
                  120,
                  initial?.prep_time_minutes || 30,
                ]),
              ]
                .sort((a, b) => a - b)
                .map((t) => (
                  <option key={t} value={t}>
                    {t} min
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="between">
          <b>People</b>
          <Stepper label="people" value={servings} set={setServings} />
        </div>
        {!again && (
          <div className="between">
            <b>Dinners</b>
            <Stepper label="dinners" value={days} set={setDays} max={7} />
          </div>
        )}
        {days > 1 && (
          <div className="stack compact">
            <label className="check">
              <input
                type="checkbox"
                checked={left}
                onChange={(e) => {
                  if (
                    e.target.checked &&
                    !reserved.length &&
                    !nights.some((n) => n < days)
                  )
                    setNights([1, 3, 5]);
                  leftovers(e.target.checked);
                }}
              />
              <span>
                Cook extra for the next night
                <small>
                  Plan {days - reserved.length} cooking{" "}
                  {days - reserved.length === 1 ? "day" : "days"} for {days}{" "}
                  dinners.
                </small>
              </span>
            </label>
            {left && (
              <div className="inset stack compact">
                <b>Leftover nights</b>
                <small>
                  Pick the nights to reheat. Each needs a fresh batch the day
                  before.
                </small>
                <div className="chips">
                  {Array.from({ length: days - 1 }, (_, index) => {
                    const n = index + 1;
                    const dt = new Date((start || today()) + "T12:00:00");
                    dt.setDate(dt.getDate() + n);
                    return (
                      <Choice
                        key={n}
                        selected={reserved.includes(n)}
                        onClick={() => {
                          setNights(
                            nights.includes(n)
                              ? nights.filter((i) => i !== n)
                              : [
                                  ...nights.filter((i) => Math.abs(i - n) > 1),
                                  n,
                                ],
                          );
                        }}
                      >
                        {dt.toLocaleDateString("en-US", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </Choice>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {!again && (
          <>
            <div className="two">
              <label>
                Prioritize
                <select value={goal} onChange={(e) => choose(e.target.value)}>
                  {Object.entries(goals).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Grocery target ($)
                <input
                  type="number"
                  inputMode="decimal"
                  min=".01"
                  max="10000"
                  step=".01"
                  placeholder="Optional"
                  value={budget}
                  onChange={(e) => budgetTo(e.target.value)}
                />
              </label>
            </div>
            {stores.length > 0 && (
              <label>
                Price book
                <select
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                >
                  <option value="">Example prices</option>
                  {stores.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}
            <small>
              Costs estimate the amounts needed, before buying full packages.
              Targets guide the choices and may be exceeded.
            </small>
            <div className="stack compact">
              <b>Favorite cuisines</b>
              <div className="chips">
                {catalog.cuisines
                  .filter((c) => c !== "Everyday")
                  .map((c) => (
                    <Choice
                      key={c}
                      selected={cuisines.includes(c)}
                      onClick={() => pick(toggle(cuisines, c))}
                    >
                      {c}
                    </Choice>
                  ))}
              </div>
            </div>
          </>
        )}
        <button
          className="action-row inset"
          type="button"
          onClick={() => {
            replace({
              kind: "planner",
              recipe: initial,
              again,
              draft: {
                start,
                days,
                servings,
                max,
                left,
                nights,
                goal,
                cuisines,
                budget,
                store,
              },
            });
            open({ kind: "settings" });
          }}
        >
          <SlidersHorizontal />
          <span>
            Dietary settings<small>{prefs || "No restrictions selected"}</small>
          </span>
          <ChevronRight />
        </button>
        <Submit>
          <CalendarDays />
          {days === 1 ? "Plan dinner" : "Plan " + days + " dinners"}
        </Submit>
      </form>
    </Sheet>
  );
}
export function Schedule({
  recipe: r,
  again,
}: {
  recipe: Recipe;
  again?: Journal;
}) {
  const {
    kitchen: k,
    open,
    recipe,
    run,
    refresh,
    go,
    path,
    planPath,
    notify,
  } = useSigned();
  const p = k.plan;
  const available =
    p?.entries.filter(
      (e) =>
        e.kind === "cook" &&
        !e.locked &&
        !p.completions?.[e.id] &&
        e.date >= today() &&
        e.recipe_id !== r.id,
    ) ?? [];
  function put(e: Entry) {
    if (!p) return;
    const payload = {
      version: p.version,
      entry_id: e.id,
      local_date: today(),
      plan_id: p.id,
      recipe_id: r.id,
      new_recipe_id: r.id,
    };
    void run(
      async () => {
        await api(
          again
            ? path + "/history/" + again.entry_id + "/again"
            : r.custom
              ? path + "/studio/save"
              : planPath + "/swap",
          "POST",
          payload,
        );
        await refresh();
      },
      () => {
        go("Planner");
        notify("Dinner and shopping list updated.");
      },
    );
  }
  return (
    <Sheet title={again ? "Cook again" : "Add to plan"}>
      <div className="recipe-summary">
        <img className="thumb" src={food(r.image)} alt="" />
        <div>
          <b>{r.name}</b>
          <small>{r.prep_time_minutes} min</small>
        </div>
      </div>
      {p && (
        <>
          <PlanPicker />
          <h3>Replace a dinner</h3>
          {r.fits_plan === false ? (
            <p className="warning">
              This recipe conflicts with this plan's dietary filters. Start a
              separate plan to use it.
            </p>
          ) : r.prep_time_minutes > p.max_minutes ? (
            <p className="warning">
              This recipe needs more than {p.max_minutes} minutes. Start a new
              plan for more time.
            </p>
          ) : available.length ? (
            <>
              <small>
                Linked leftovers will update and shopping checkmarks will clear.
              </small>
              {available.map((e) => (
                <Row
                  key={e.id}
                  label={dateLabel(e.date)}
                  detail={recipe(e.recipe_id)?.name}
                  icon={<ArrowLeftRight />}
                  onClick={() => put(e)}
                />
              ))}
            </>
          ) : (
            <p>No upcoming unlocked cooking days to replace.</p>
          )}
        </>
      )}
      <button
        className="primary"
        onClick={() => open({ kind: "planner", recipe: r, again })}
      >
        <Plus />
        Start a new plan
      </button>
    </Sheet>
  );
}
export function Swap({ entry: e }: { entry: Entry }) {
  const { kitchen: k, recipe, save, planPath, close, busy, open } = useSigned();
  const p = k.plan!,
    current = recipe(e.recipe_id),
    fresh = e.kind === "leftover";
  const [query, search] = useState("");
  const results = k.recipes.filter(
    (r) =>
      !r.shared_only &&
      r.eligible &&
      r.fits_plan !== false &&
      r.prep_time_minutes <= p.max_minutes &&
      (fresh || r.id !== e.recipe_id) &&
      r.name.toLowerCase().includes(query.toLowerCase()),
  );
  const variants = k.variants.filter(
    (r) =>
      r.substitution?.original === e.recipe_id &&
      r.fits_plan !== false &&
      r.prep_time_minutes <= p.max_minutes,
  );
  return (
    <Sheet
      title={(fresh ? "Cook fresh on " : "Swap ") + weekday(e.date)}
      eyebrow={current?.name}
    >
      <p>
        {fresh
          ? "Choose a fresh dinner for this night. Finished batches stay in your journal. Unstarted batches shrink to fit. Review shopping items again after the change."
          : "Choose a replacement within " +
            p.max_minutes +
            " minutes. Linked leftovers update with it and shopping checkmarks reset."}
      </p>
      {!fresh && variants.length > 0 && (
        <div className="inset">
          <h3>Try a substitution</h3>
          {variants.map((r) => (
            <Row
              key={r.id}
              label={
                title(r.substitution!.to) +
                " instead of " +
                r.substitution!.from
              }
              onClick={() => open({ kind: "recipe", recipe: r })}
            />
          ))}
        </div>
      )}
      <label>
        Find another dinner
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Search dishes"
        />
      </label>
      {!fresh && (
        <button
          className="secondary"
          disabled={busy || !results.length}
          onClick={() =>
            save(
              planPath + "/swap-auto",
              "POST",
              { version: p.version, entry_id: e.id },
              "Dinner swapped.",
              close,
            )
          }
        >
          <RefreshCw />
          Pick for me
        </button>
      )}
      {results.map((r) => (
        <div className="between" key={r.id}>
          <button
            className="plan-dish"
            onClick={() => open({ kind: "recipe", recipe: r })}
          >
            <img className="thumb" src={food(r.image)} alt="" />
            <span>
              {r.name}
              <small>
                {r.prep_time_minutes} min / {money(r.cost_cents)} per serving
              </small>
            </span>
          </button>
          <button
            className="secondary"
            aria-label={"Choose " + r.name}
            disabled={busy}
            onClick={() =>
              save(
                fresh ? planPath : planPath + "/swap",
                fresh ? "PATCH" : "POST",
                {
                  version: p.version,
                  entry_id: e.id,
                  new_recipe_id: r.id,
                  ...(fresh ? { action: "fresh" } : {}),
                },
                fresh
                  ? "Fresh dinner planned. Shopping list updated."
                  : "Dinner swapped. Shopping list updated.",
                close,
              )
            }
          >
            Choose
          </button>
        </div>
      ))}
      {!results.length && (
        <p>
          No matching replacements. Try a different search or review your
          settings.
        </p>
      )}
    </Sheet>
  );
}
export function Manage() {
  const {
    kitchen: k,
    save,
    planPath,
    close,
    run,
    notify,
    refresh,
  } = useSigned();
  const p = k.plan!;
  const [servings, change] = useState(p.servings),
    [deleting, remove] = useState(false);
  return (
    <Sheet title="Manage plan">
      <h3>
        {dateLabel(p.start_date)} / {p.entries.length}{" "}
        {p.entries.length === 1 ? "dinner" : "dinners"}
      </h3>
      {Object.keys(p.completions || {}).length ? (
        <small>Servings are fixed after the first meal is recorded.</small>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              planPath,
              "PATCH",
              { action: "servings", servings, version: p.version },
              "Servings and shopping list updated.",
              close,
            );
          }}
        >
          <div className="between">
            <b>People</b>
            <Stepper value={servings} set={change} label="people" />
          </div>
          <Submit disabled={servings === p.servings}>Update portions</Submit>
        </form>
      )}
      <div className="inset stack">
        <h3>Remove plan</h3>
        <p>
          Completed dinners and photos stay in your journal. Live lists will
          stop working. This won’t reverse previous pantry changes.
        </p>
        {deleting ? (
          <div className="actions">
            <button
              className="danger"
              onClick={() =>
                void run(
                  async () => {
                    await api(planPath, "DELETE", { version: p.version });
                    await refresh("");
                  },
                  () => {
                    close();
                    notify("Plan removed.");
                  },
                )
              }
            >
              Yes, remove plan
            </button>
            <button className="secondary" onClick={() => remove(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="danger" onClick={() => remove(true)}>
            <Trash2 />
            Remove plan
          </button>
        )}
      </div>
    </Sheet>
  );
}
type Message = { role: "user" | "assistant"; content: string };
export function Helper({
  savings = false,
  preview,
}: {
  savings?: boolean;
  preview?: Suggestion;
}) {
  const {
    kitchen: k,
    planPath,
    path,
    recipe,
    go,
    open,
    replace,
    run,
    refresh,
    notify,
    busy,
  } = useSigned();
  const p = k.plan;
  const [text, type] = useState(savings ? "Find a cheaper swap" : ""),
    [result, display] = useState<Suggestion | null>(preview ?? null),
    [ai, enable] = useState(false);
  const [conversation, setConversation] = useState<Message[]>([]),
    [receipt, setReceipt] = useState<{
      id: string;
      text: string;
      day: string;
      version: number;
    } | null>(null);
  const auto = useRef(savings && !preview);
  const editor = useRef<HTMLTextAreaElement>(null);
  const revise = (value: string) => {
    type(value);
    display(null);
    requestAnimationFrame(() => editor.current?.focus());
  };
  function explore(sheet: Modal) {
    if (result?.request) replace({ kind: "helper", preview: result });
    open(sheet);
  }
  useEffect(() => {
    if (auto.current) {
      auto.current = false;
      ask();
    }
  }, []);
  function ask() {
    const message = text.trim();
    if (!message) return;
    if (ai && p) {
      const messages: Message[] = [
        ...conversation,
        { role: "user", content: message },
      ];
      const operation =
        receipt?.text === message
          ? receipt
          : {
              id: crypto.randomUUID(),
              text: message,
              day: today(),
              version: p.version,
            };
      setReceipt(operation);
      display(null);
      void run(
        async () => {
          const r = await api<{
            message: string;
            status: string;
            replayed?: boolean;
          }>(planPath + "/assistant", "POST", {
            operation_id: operation.id,
            version: operation.version,
            local_date: operation.day,
            messages,
          });
          await refresh();
          return r;
        },
        (r) => {
          display({
            message:
              (r.replayed ? "This request was already processed. " : "") +
              r.message,
            action: r.status,
            recipes: [],
          });
          type("");
          setReceipt(null);
          setConversation(
            r.status === "clarify" && messages.length < 7
              ? [...messages, { role: "assistant", content: r.message }]
              : [],
          );
        },
      );
    } else {
      const request = {
        plan_id: p?.id,
        local_date: today(),
        message,
        operation_id: crypto.randomUUID(),
      };
      display(null);
      void run(
        () => api<Suggestion>(path + "/companion", "POST", request),
        (r) => {
          display({ ...r, request });
          type("");
          requestAnimationFrame(() =>
            document
              .getElementById("helper-response")
              ?.scrollIntoView({ block: "start" }),
          );
        },
      );
    }
  }
  function apply(proposal: Suggestion, recipe_id?: string) {
    if (!proposal.proposal_id || !proposal.request) return;
    void run(
      async () => {
        const receipt = await api<{
          plan_id: string;
          action: string;
          replayed?: boolean;
        }>(path + "/companion/apply", "POST", {
          ...proposal.request,
          proposal_id: proposal.proposal_id,
          recipe_id,
        });
        await refresh(receipt.plan_id);
        return receipt;
      },
      (receipt) => {
        go(receipt.action === "extra" ? "Shopping" : "Planner");
        notify(
          receipt.replayed
            ? "This request was already applied."
            : receipt.action === "draft"
              ? "New plan saved. Your list is ready."
              : receipt.action === "extra"
                ? "Extra added to your lists."
                : "Dinner and shopping list updated.",
        );
      },
    );
  }
  const exampleDay = p?.entries.find(
    (e) => e.kind === "cook" && !e.locked && !p.completions?.[e.id],
  );
  const quick = exampleDay
    ? "Swap " + weekday(exampleDay.date) + " for something quicker"
    : "Find a quick dinner";
  return (
    <Sheet
      title="Ask myChef"
      eyebrow={ai ? "AI meal swaps" : "Local kitchen helper"}
    >
      {!result?.request && (
        <>
          {k.assistant && p && (
            <div className="chips">
              {["Local", "AI swap"].map((v, i) => (
                <Choice
                  key={v}
                  selected={!!i === ai}
                  onClick={() => {
                    enable(!!i);
                    display(null);
                    setConversation([]);
                    setReceipt(null);
                    type("");
                  }}
                >
                  {v}
                </Choice>
              ))}
            </div>
          )}
          <p>
            {ai
              ? "A clear request changes one cooking day and its leftovers immediately. Your message, plan, pantry and dietary settings go to OpenAI."
              : "Draft a week, build a bowl, swap dinner or add groceries. Review changes before saving. No AI credits needed."}
          </p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <label>
              Your request
              <textarea
                ref={editor}
                aria-label="Your request"
                value={text}
                onChange={(e) => type(e.target.value)}
                placeholder={quick}
                rows={2}
                maxLength={ai ? 800 : 300}
                required
              />
            </label>
            <Submit disabled={!text.trim()}>
              <Send />
              {receipt?.text === text.trim()
                ? "Retry request"
                : ai
                  ? "Send AI swap"
                  : "Ask myChef"}
            </Submit>
          </form>
          <small>Try a request</small>
          <div className="chips">
            {(ai
              ? [
                  quick,
                  "Swap " +
                    (exampleDay ? weekday(exampleDay.date) : "Monday") +
                    " for something with spinach",
                ]
              : [
                  quick,
                  "Plan 5 vegan dinners for 2 under $35 with leftovers",
                  ...(p
                    ? [
                        "What’s for dinner tonight?",
                        "Check my budget",
                        "Find a cheaper swap",
                        "Add 2 cups of rice to my list",
                      ]
                    : []),
                  "Use my pantry",
                  "What groceries do I need?",
                  "Make a bowl with chickpeas and spinach",
                  "Find dinners with spinach",
                  "Cheap vegetarian dinners",
                ]
            ).map((v) => (
              <button
                className="choice"
                key={v}
                onClick={() => {
                  type(v);
                  editor.current?.focus();
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
      {result && (
        <div
          className="inset stack helper-response"
          id="helper-response"
          role="status"
        >
          {result.request && (
            <div className="between">
              <strong>{result.request.message}</strong>
              <button
                type="button"
                className="link"
                onClick={() => revise(result.request!.message)}
              >
                Edit request
              </button>
            </div>
          )}
          <p>{result.message}</p>
          {result.draft && (
            <DraftCard draft={result.draft} apply={() => apply(result)} />
          )}
          {result.action === "extra" && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => apply(result)}
            >
              Add extra to list
            </button>
          )}
          {result.action === "planner" && (
            <button className="primary" onClick={() => go("Planner")}>
              Open planner <ArrowRight />
            </button>
          )}
          {result.action === "swapped" && (
            <button className="primary" onClick={() => go("Planner")}>
              See updated plan
            </button>
          )}
          {result.action === "shopping" && (
            <button className="primary" onClick={() => go("Shopping")}>
              Open shopping list <ArrowRight />
            </button>
          )}
          {result.recipes.map((x) => {
            const r = recipe(x.id) ?? x.dish;
            if (!r) return null;
            return (
              <div key={x.id} className="stack">
                <button
                  className="plan-dish"
                  onClick={() => explore({ kind: "recipe", recipe: r })}
                >
                  <img className="thumb" src={food(r.image)} alt="" />
                  <span>
                    {r.name}
                    <small>
                      {r.prep_time_minutes} min / {money(x.missing_cents)} est.
                      for missing ingredients ({x.servings}{" "}
                      {x.servings === 1 ? "serving" : "servings"})
                    </small>
                    <small>{x.reasons.join(", ")}</small>
                  </span>
                </button>
                {x.changes && (
                  <ShoppingImpact
                    impact={x.changes}
                    expanded={result.recipes.length === 1}
                  />
                )}
                {result.action === "swap" ? (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => apply(result, x.id)}
                  >
                    Swap to {r.name}
                  </button>
                ) : (
                  <button
                    className="secondary"
                    onClick={() => explore({ kind: "schedule", recipe: r })}
                  >
                    Add to plan
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {result?.request && (
        <button
          className="secondary"
          disabled={busy}
          onClick={() => revise("")}
        >
          Ask something else
        </button>
      )}
      {(conversation.length > 0 || receipt) && (
        <button
          className="link"
          onClick={() => {
            setConversation([]);
            setReceipt(null);
            display(null);
            type("");
          }}
        >
          Start a new request
        </button>
      )}
    </Sheet>
  );
}

function ShoppingImpact({
  impact,
  expanded,
}: {
  impact: ShoppingChange;
  expanded: boolean;
}) {
  return (
    <details className="helper-changes" open={expanded}>
      <summary>Shopping changes</summary>
      <p>{impact.message}</p>
      {(["added", "removed", "changed"] as const).map(
        (key) =>
          impact[key].length > 0 && (
            <div key={key}>
              <b>
                {key === "added"
                  ? "Add"
                  : key === "removed"
                    ? "Remove"
                    : "Adjust"}
              </b>
              <ul>
                {impact[key].map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
            </div>
          ),
      )}
      <small>
        Review checkmarks again after a swap. Totals use estimates for
        quantities needed.
      </small>
    </details>
  );
}
function DraftCard({
  draft,
  apply,
}: {
  draft: WeekPreview;
  apply: () => void;
}) {
  const { recipe, busy } = useSigned();
  const q = draft.quote;
  return (
    <section className="stack">
      <div className="helper-summary">
        <strong>
          {q.total_cents == null
            ? q.count + " grocery items"
            : money(q.total_cents) + " estimated"}
        </strong>
        <span>Up to {draft.max_minutes} min per dinner</span>
        {draft.budget_cents != null && (
          <span>
            Target {money(draft.budget_cents)}
            {q.total_cents != null && q.total_cents > draft.budget_cents
              ? " · " + money(q.total_cents - draft.budget_cents) + " over"
              : ""}
          </span>
        )}
        <small>
          Uses{" "}
          {draft.store
            ? "your " +
              draft.store +
              " prices where available and example prices"
            : "example prices"}{" "}
          for missing quantities and extras. Whole packages may cost more.
          {q.unpriced ? " Some items have no price." : ""}
        </small>
      </div>
      {draft.dates.map((entry) => {
        const dish = recipe(entry.recipe_id);
        if (!dish) return null;
        return (
          <div key={entry.date} className="plan-dish">
            <img className="thumb" src={food(dish.image)} alt="" />
            <span>
              <small>
                {dateLabel(entry.date)} ·{" "}
                {entry.kind === "cook"
                  ? dish.prep_time_minutes + " min"
                  : "Reserved leftovers"}
              </small>
              {dish.name}
            </span>
          </div>
        );
      })}
      <details className="helper-changes">
        <summary>Preview {q.count} shopping items</summary>
        {q.count ? (
          <ul>
            {q.items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>Your pantry covers this plan.</p>
        )}
      </details>
      <button className="primary" disabled={busy} onClick={apply}>
        Save this plan
      </button>
    </section>
  );
}
