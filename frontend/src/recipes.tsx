import { demo, food } from "./api";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  ChefHat,
  Clock3,
  Heart,
  SlidersHorizontal,
  CalendarPlus,
  ShoppingBasket,
  Search,
  Users,
  Flame,
  Utensils,
  Share2,
  Plus,
  ChevronRight,
  Sparkles,
  Carrot,
  RefreshCw,
  Play,
  ArrowLeftRight,
  Leaf,
  Bookmark,
  CalendarDays,
} from "lucide-react";
import {
  useApp,
  useSigned,
  Empty,
  Sheet,
  Choice,
  Stepper,
  Submit,
} from "./context";
import {
  day,
  today,
  title,
  measure,
  money,
  goals,
  type Recipe,
  type Entry,
  type Plan,
} from "./model";
import { api } from "./api";

export function Favorite({ r }: { r: Recipe }) {
  const { kitchen, begin, save, path, busy, run, notify, refresh, tab } =
    useApp();
  const selected = kitchen?.favorites.includes(r.id) ?? false;
  function toggle() {
    if (!kitchen) {
      begin(tab, { kind: "recipe", recipe: r }, r.id);
      return;
    }
    if (
      (r.custom &&
        !kitchen.recipes.some((i) => i.id === r.id && !i.shared_only)) ||
      r.shared_only
    ) {
      void run(
        async () => {
          await api(path + "/studio/save", "POST", { recipe_id: r.id });
          await refresh();
        },
        () => notify("Saved to your recipes."),
      );
      return;
    }
    save(
      path + "/favorites/" + r.id,
      selected ? "DELETE" : "POST",
      undefined,
      selected ? "Removed from favorites." : "Saved to favorites.",
    );
  }
  return (
    <button
      className={"icon favorite" + (selected ? " liked" : "")}
      aria-pressed={selected}
      aria-label={(selected ? "Unsave " : "Save ") + r.name}
      disabled={busy || (!selected && r.matches_diet === false)}
      onClick={toggle}
    >
      <Heart fill={selected ? "currentColor" : "none"} />
    </button>
  );
}
export function Card({
  r,
  reason,
  action,
}: {
  r: Recipe;
  reason?: string;
  action?: React.ReactNode;
}) {
  const { open } = useApp();
  return (
    <article className="food-card">
      <button
        className="card-cover"
        onClick={() => open({ kind: "recipe", recipe: r })}
      >
        <img loading="lazy" src={food(r.image)} alt="" />
        <span className="time-tag">
          <Clock3 />
          {r.prep_time_minutes} min
        </span>
        <span className="sr">View {r.name}</span>
      </button>
      <Favorite r={r} />
      <div className="food-body">
        <button
          className="card-name"
          onClick={() => open({ kind: "recipe", recipe: r })}
        >
          {r.name}
        </button>
        <div className="meta">
          {r.nutrition && <span>{r.nutrition.kcal} kcal</span>}
          <span>
            {r.cuisine}
            {r.dietary_tags.includes("vegan") && <Leaf aria-label="Vegan" />}
          </span>
        </div>
        {reason && <p className="reason">{reason}</p>}
        {action}
      </div>
    </article>
  );
}
const featured = ["n01", "d6", "n11", "n06", "n08"];
export function HomePage() {
  const { kitchen, recipe, go, open, begin, busy, setSearch, catalog } =
    useApp();
  const plan = kitchen?.plan;
  const [slide, slideTo] = useState(0);
  const [selectedId, select] = useState("");
  const pending = plan?.entries.filter(
    (e) =>
      !plan.completions?.[e.id] &&
      (!e.source_entry_id || plan.completions?.[e.source_entry_id]),
  );
  const next =
    pending?.find((e) => e.date >= today()) || pending?.[0] || plan?.entries[0];
  const entry = plan?.entries.find((e) => e.id === selectedId) ?? next;
  const ideas = (kitchen ? kitchen.recommendations.map((x) => x.id) : featured)
    .map((id) => recipe(id)!)
    .filter(Boolean);
  const r = entry ? recipe(entry.recipe_id) : ideas[slide % ideas.length];
  const meals = plan?.entries;
  const done = entry && plan?.completions?.[entry.id];
  const left = entry?.kind === "leftover";
  const needsBatch =
    left && !done && !plan?.completions?.[entry?.source_entry_id || ""];
  const source = plan?.entries.find((e) => e.id === entry?.source_entry_id);
  const current = entry && plan?.progress?.[entry.id];
  const count = kitchen?.list?.shopping_list_items.filter(
    (i) => !i.checked,
  ).length;
  const warning = entry && plan?.leftover_warnings?.[entry.id];
  const eligible =
    (r?.eligible !== false && (!entry || r?.fits_plan !== false) && !warning) ||
    done;
  function discover() {
    setSearch("");
    go("Recipes");
  }
  const publicIdeas = ["n03", "r4", "n04", "d2", "n10", "n08", "n14", "d3"].map(
    (id) => catalog.recipes.find((r) => r.id === id)!,
  );
  const suggestions = kitchen
    ? ideas.filter((x) => x.id !== r?.id).slice(0, 4)
    : publicIdeas.slice(0, 4);
  return (
    <div className="page-stack">
      {r ? (
        <article
          className={"hero" + (["n01", "d6"].includes(r.id) ? " panorama" : "")}
        >
          <img
            className="hero-image"
            src={food(
              r.id === "n01" ? "salmon" : r.id === "d6" ? "tacos" : r.image,
            )}
            alt=""
            fetchPriority="high"
          />
          <div className="hero-copy">
            <p className="hero-tag">
              <Utensils />
              {entry
                ? done
                  ? "Cooked"
                  : entry.date === today()
                    ? "Tonight's dinner"
                    : day(entry.date, { weekday: "long" }) + " dinner"
                : "Dinner spotlight"}
            </p>
            <h2>{r.name}</h2>
            <div className="hero-meta">
              <span>
                <Clock3 />
                {left ? "Reheat" : r.prep_time_minutes + " min"}
              </span>
              <span>
                <Users />
                {entry?.servings || r.base_servings}{" "}
                {(entry?.servings || r.base_servings) === 1
                  ? "serving"
                  : "servings"}
              </span>
              {r.nutrition && (
                <span>
                  <Flame />
                  {r.nutrition.kcal} kcal
                </span>
              )}
            </div>
            {!eligible && (
              <p className="white">
                {warning ||
                  "Your dietary settings no longer match this dinner."}
              </p>
            )}
            <div className="actions">
              {entry && eligible && needsBatch && source ? (
                <button
                  className="hero-btn"
                  onClick={() => open({ kind: "cook", entry: source })}
                >
                  Cook {day(source.date)}'s batch first <ArrowRight />
                </button>
              ) : entry && eligible ? (
                <button
                  className="hero-btn"
                  onClick={() => open({ kind: "cook", entry })}
                >
                  {done ? <Check /> : <Play fill="currentColor" />}
                  {done
                    ? "View record"
                    : current
                      ? "Resume cooking"
                      : left
                        ? "Serve leftovers"
                        : "Start cooking"}
                </button>
              ) : entry ? (
                <button
                  className="hero-btn"
                  onClick={() =>
                    left || entry.locked
                      ? go("Planner")
                      : open({ kind: "swap", entry })
                  }
                >
                  Change meal <ArrowRight />
                </button>
              ) : (
                <button
                  className="hero-btn"
                  onClick={() => open({ kind: "recipe", recipe: r })}
                >
                  View recipe <ArrowRight />
                </button>
              )}
              {entry ? (
                <button
                  className="hero-link"
                  onClick={() => open({ kind: "recipe", recipe: r })}
                >
                  <BookOpen />
                  Recipe
                </button>
              ) : (
                <button
                  className="hero-link"
                  disabled={busy}
                  onClick={() =>
                    kitchen
                      ? open({ kind: "planner" })
                      : begin("Today", { kind: "planner" })
                  }
                >
                  <CalendarDays />
                  Plan my week
                </button>
              )}
            </div>
          </div>
          <Favorite r={r} />
          {!entry && ideas.length > 1 && (
            <div className="slide-controls">
              <button
                aria-label="Previous featured dinner"
                onClick={() =>
                  slideTo((slide + ideas.length - 1) % ideas.length)
                }
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next featured dinner"
                onClick={() => slideTo((slide + 1) % ideas.length)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </article>
      ) : (
        <Empty
          heading="No dinner matches yet"
          icon={<SlidersHorizontal />}
          action={
            <button
              className="primary"
              onClick={() => open({ kind: "settings" })}
            >
              Review dietary settings
            </button>
          }
        >
          Your exclusions are still in place. Adjust your settings or try a
          custom bowl.
        </Empty>
      )}
      {demo ? (
        <div className="guest-banner">
          <span>
            <b>Offline demo</b> Try the sample week. Your changes reset when you
            reload.
          </span>
          <button onClick={() => open({ kind: "helper" })}>
            Ask myChef <ArrowRight />
          </button>
        </div>
      ) : (
        kitchen?.guest && (
          <div className="guest-banner">
            <span>
              <b>Sample kitchen</b> Try it for 24 hours or save your changes.
            </span>
            <button onClick={() => open({ kind: "claim" })}>
              Save kitchen
              <ArrowRight />
            </button>
          </div>
        )
      )}
      {meals && plan && (
        <section>
          <div className="section-heading">
            <h2>Your week</h2>
            <button onClick={() => go("Planner")}>
              Edit plan <ArrowRight />
            </button>
          </div>
          <div
            className="week-strip"
            style={
              { "--days": Math.min(meals.length, 7) } as React.CSSProperties
            }
          >
            {meals.map((e) => (
              <DayCard
                key={e.id}
                entry={e}
                plan={plan}
                active={entry?.id === e.id}
                select={() => select(e.id)}
              />
            ))}
          </div>
          <div className="quick-links">
            <button onClick={() => go("Shopping")}>
              <ShoppingBasket />
              <div>
                <b>Shopping list</b>
                <small>
                  {kitchen.list?.warnings.length
                    ? "Review settings"
                    : count
                      ? count + " items left"
                      : "All caught up"}
                </small>
              </div>
              <ChevronRight />
            </button>
            <button onClick={() => go("Pantry")}>
              <Carrot />
              <div>
                <b>My pantry</b>
                <small>{kitchen.pantry.length} ingredients tracked</small>
              </div>
              <ChevronRight />
            </button>
            <button onClick={() => open({ kind: "helper" })}>
              <Sparkles />
              <div>
                <b>Ask myChef</b>
                <small>Find a better fit for tonight</small>
              </div>
              <ChevronRight />
            </button>
          </div>
        </section>
      )}
      {kitchen && !plan && (
        <div className="callout">
          <div>
            <h3>Plan your first week</h3>
            <p>
              Set dietary preferences, add what you have, then pick your
              dinners.
            </p>
          </div>
          <div className="actions">
            <button
              className="secondary"
              onClick={() => open({ kind: "settings" })}
            >
              Preferences
            </button>
            <button
              className="primary"
              onClick={() => open({ kind: "planner" })}
            >
              Plan dinners
            </button>
          </div>
        </div>
      )}
      {suggestions.length > 0 && (
        <section>
          <div className="section-heading">
            <h2>{kitchen ? "Picked for you" : "Weeknight favorites"}</h2>
            <button onClick={discover}>
              All recipes <ArrowRight />
            </button>
          </div>
          <div className="gallery home-gallery">
            {suggestions.map((r) => (
              <Card
                key={r.id}
                r={r}
                reason={
                  kitchen?.recommendations.find((rec) => rec.id === r.id)
                    ?.reasons[0]
                }
              />
            ))}
          </div>
        </section>
      )}
      {!kitchen && (
        <div className="callout">
          <div>
            <h3>Take a week for a spin</h3>
            <p>
              Try a five-dinner plan with a sample pantry. No sign-up needed.
            </p>
          </div>
          <button className="primary" disabled={busy} onClick={() => begin()}>
            <ChefHat />
            Try a sample week
          </button>
        </div>
      )}
      <footer>
        <button onClick={() => open({ kind: "privacy" })}>
          About myChef & privacy
        </button>
        <span>Nutrition and prices are estimates.</span>
      </footer>
    </div>
  );
}
function DayCard({
  entry: e,
  plan,
  active,
  select,
}: {
  entry: Entry;
  plan: Plan;
  active: boolean;
  select: () => void;
}) {
  const { recipe } = useApp();
  const r = recipe(e.recipe_id);
  return (
    <button
      className={"day-card" + (active ? " active" : "")}
      onClick={select}
      aria-pressed={active}
    >
      <span>
        {e.date === today()
          ? "Today"
          : day(e.date, { weekday: "short", day: "numeric" })}
        {plan.completions?.[e.id] ? (
          <Check />
        ) : e.kind === "leftover" ? (
          <RefreshCw />
        ) : null}
      </span>
      {r && <img src={food(r.image)} alt="" />}
      <strong>{r?.name || "Missing recipe"}</strong>
    </button>
  );
}
export function Recipes() {
  const { catalog, kitchen, search, setSearch, open, begin, busy } = useApp();
  const [group, filter] = useState("All recipes"),
    [cuisine, pickCuisine] = useState(""),
    [sort, setSort] = useState("Featured"),
    [limit, cap] = useState(120);
  const [expanded, show] = useState(false);
  const options = [
    "All recipes",
    "Favorites",
    "Under 25 min",
    "Vegetarian",
    "Vegan",
    "Gluten-free",
    "My creations",
  ];
  const recipes = (kitchen?.recipes ?? catalog.recipes).filter(
    (r) => !r.shared_only && (!kitchen || r.matches_diet !== false),
  );
  const term = search.trim().toLowerCase();
  const filtered = recipes.filter(
    (r) =>
      r.prep_time_minutes <= limit &&
      (!cuisine || r.cuisine === cuisine) &&
      [
        r.name,
        r.cuisine,
        r.meal_type,
        ...r.ingredients.map((i) => i.name),
      ].some((x) => x.toLowerCase().includes(term)) &&
      (group === "All recipes" ||
        (group === "Favorites" && kitchen?.favorites.includes(r.id)) ||
        (group === "My creations" && r.custom) ||
        (group === "Under 25 min" && r.prep_time_minutes < 25) ||
        r.dietary_tags.includes(group.toLowerCase())),
  );
  const order = (r: Recipe) =>
    sort === "Fastest"
      ? r.prep_time_minutes
      : sort === "Pantry match"
        ? -r.pantry_percent
        : sort === "More protein"
          ? -(r.nutrition?.protein || 0)
          : sort === "Lowest cost"
            ? (r.cost_cents ?? 99999)
            : featured.includes(r.id)
              ? featured.indexOf(r.id)
              : r.meal_type === "dinner"
                ? 10
                : 12;
  filtered.sort((a, b) => order(a) - order(b));
  function reset() {
    filter(options[0]);
    pickCuisine("");
    setSort("Featured");
    cap(120);
    setSearch("");
  }
  return (
    <div className="page-stack">
      <div className="tools">
        <label className="search-box">
          <Search />
          <input
            type="search"
            value={search}
            placeholder="Search by dish or ingredient"
            aria-label="Find a recipe"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button
          className="secondary"
          aria-expanded={expanded}
          onClick={() => show(!expanded)}
        >
          <SlidersHorizontal />
          Filters
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            kitchen
              ? open({ kind: "studio" })
              : begin("Recipes", { kind: "studio" })
          }
        >
          <Plus />
          Build a bowl
        </button>
      </div>
      {expanded && (
        <div className="controls">
          <label>
            Cuisine
            <select
              value={cuisine}
              onChange={(e) => pickCuisine(e.target.value)}
            >
              <option value="">All cuisines</option>
              {catalog.cuisines.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Time limit
            <select value={limit} onChange={(e) => cap(+e.target.value)}>
              {[15, 20, 25, 30, 40, 120].map((n) => (
                <option key={n} value={n}>
                  {n === 120 ? "Any time" : n + " min"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {[
                "Featured",
                "Fastest",
                "Pantry match",
                "Lowest cost",
                "More protein",
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button className="link" onClick={reset}>
            Clear filters
          </button>
        </div>
      )}
      <div className="chips">
        {options.map((g) => (
          <Choice key={g} selected={g === group} onClick={() => filter(g)}>
            {g}
          </Choice>
        ))}
      </div>
      <section>
        <div className="section-heading">
          <h2>
            {filtered.length} {filtered.length === 1 ? "recipe" : "recipes"}
          </h2>
          {kitchen && (
            <button onClick={() => open({ kind: "settings" })}>
              Dietary settings
              <SlidersHorizontal />
            </button>
          )}
        </div>
        {!filtered.length ? (
          <Empty
            icon={<BookOpen />}
            heading="No recipes here yet"
            action={
              <button className="secondary" onClick={reset}>
                Show all recipes
              </button>
            }
          >
            {group === "Favorites"
              ? "Tap the heart on a recipe to save it."
              : group === "My creations"
                ? "Your saved bowls and substitutions will appear here."
                : "Try another ingredient or clear your filters."}
          </Empty>
        ) : (
          <div className="gallery">
            {filtered.map((r) => (
              <Card
                r={r}
                key={r.id}
                reason={
                  r.meal_type === "dinner"
                    ? sort === "Pantry match"
                      ? r.pantry_percent + "% in your pantry"
                      : money(r.cost_cents) + " per serving, est."
                    : title(r.meal_type) + " idea"
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
export function Details({ recipe: r }: { recipe: Recipe }) {
  const { kitchen, open, begin, busy } = useApp();
  const [servings, setServings] = useState(r.base_servings);
  const active = kitchen?.recipes.find((x) => x.id === r.id) ?? r;
  const alternatives =
    kitchen?.variants.filter((x) => x.substitution?.original === r.id) ?? [];
  const nutrition = r.nutrition;
  const ok = active.eligible !== false && r.meal_type === "dinner";
  const allergens = [
    ...new Set(r.ingredients.flatMap((i) => i.allergens || [])),
  ];
  return (
    <Sheet title={r.name} eyebrow={r.cuisine + " / " + title(r.meal_type)} wide>
      <div className="detail-top">
        <img src={food(r.image)} alt="" />
        <div>
          <div className="between">
            <span className="inline">
              <Clock3 />
              {r.prep_time_minutes} min
            </span>
            <Favorite r={active} />
          </div>
          <div className="chips">
            {r.dietary_tags.map((t) => (
              <span key={t} className="tag">
                {title(t)}
              </span>
            ))}
          </div>
          {nutrition && (
            <div className="nutrition">
              {[
                ["kcal", nutrition.kcal],
                ["protein", nutrition.protein + " g"],
                ["carbs", nutrition.carbs + " g"],
                ["fat", nutrition.fat + " g"],
              ].map(([label, value]) => (
                <div key={label}>
                  <b>{value}</b>
                  <small>{label}</small>
                </div>
              ))}
            </div>
          )}
          <small>
            Estimates per serving
            {nutrition?.fiber != null
              ? " / " + nutrition.fiber + " g fiber"
              : ""}
            {active.cost_cents != null
              ? " / " +
                money(active.cost_cents) +
                (kitchen?.plan?.store
                  ? " using your price book and examples"
                  : " at example prices")
              : ""}
          </small>
          {active.experience && (
            <p className="inset">{active.experience.note}</p>
          )}
          {r.substitution && (
            <p>
              {title(r.substitution.to)} replaces {r.substitution.from}. The
              image shows the original.
            </p>
          )}
          {r.components && (
            <p>Illustrative bowl. Follow your selected ingredients below.</p>
          )}
          <div className="actions">
            {ok && (
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  kitchen
                    ? open({ kind: "schedule", recipe: r })
                    : begin("Planner", { kind: "schedule", recipe: r })
                }
              >
                <CalendarPlus />
                Add to plan
              </button>
            )}
            <button
              className="secondary"
              onClick={() =>
                open({
                  kind: "shareCode",
                  code: "MC1/R/" + r.id,
                  title: r.name,
                })
              }
            >
              <Share2 />
              Recipe code
            </button>
            {kitchen && !kitchen.guest && (
              <button
                className="secondary"
                onClick={() =>
                  open({ kind: "share", type: "recipe", recipe: r })
                }
              >
                <Share2 />
                Share
              </button>
            )}
            {r.components && (
              <button
                className="secondary"
                onClick={() =>
                  open({ kind: "studio", components: r.components })
                }
              >
                Customize
              </button>
            )}
          </div>
          {!ok && (
            <p className="warning">
              {active.matches_diet === false || r.meal_type === "dinner"
                ? "This recipe conflicts with your current settings."
                : "The planner schedules dinners. You can still follow this recipe here."}
            </p>
          )}
        </div>
      </div>
      <div className="between">
        <h3>Ingredients</h3>
        <div className="inline">
          Servings{" "}
          <Stepper
            value={servings}
            label="servings"
            set={setServings}
            max={16}
          />
        </div>
      </div>
      {servings > r.base_servings && (
        <small>
          Scaled up from {r.base_servings} servings. Use a larger pan or cook in
          batches and allow extra time.
        </small>
      )}
      <div className="ingredient-grid">
        {r.ingredients.map((i) => (
          <div key={i.name}>
            <span>{title(i.name)}</span>
            <b>{measure(i, servings / r.base_servings)}</b>
          </div>
        ))}
      </div>
      <small>
        {allergens.length
          ? "Tagged allergens include " + allergens.join(", ") + ". "
          : ""}
        Check packages for other ingredients and cross-contact. Photos are
        illustrations. Measure grains dry and beans by canned weight.
      </small>
      {alternatives.length > 0 && (
        <div className="inset">
          <h3>Make it yours</h3>
          {alternatives.map((v) => (
            <button
              className="action-row"
              key={v.id}
              onClick={() => open({ kind: "recipe", recipe: v })}
            >
              <ArrowLeftRight />
              Swap {v.substitution?.from} for {v.substitution?.to}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      )}
      <h3>Method</h3>
      <ol className="method">
        {r.steps.map((step, n) => (
          <li key={n}>
            {step.instruction}
            {step.tip && <small>{step.tip}</small>}
          </li>
        ))}
      </ol>
      {ok && (
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            kitchen
              ? open({ kind: "planner", recipe: r })
              : begin("Planner", { kind: "planner", recipe: r })
          }
        >
          Plan just this meal <ArrowRight />
        </button>
      )}
    </Sheet>
  );
}
export function Studio({ initial }: { initial?: Record<string, string> }) {
  const { catalog, kitchen, path, run, refresh, notify, open, close } =
    useSigned();
  const [selected, select] = useState<Record<string, string>>(initial ?? {}),
    [time, change] = useState(30),
    [goal, prefer] = useState("pantry"),
    [ideas, setIdeas] = useState<Recipe[]>([]),
    [message, type] = useState("");
  const [ai, enable] = useState(false);
  function submit() {
    void run(
      async () =>
        ai
          ? [
              await api<Recipe>(path + "/studio/compose", "POST", {
                message,
                max_minutes: time,
              }),
            ]
          : api<Recipe[]>(path + "/studio/suggest", "POST", {
              components: selected,
              max_minutes: time,
              goal,
            }),
      setIdeas,
    );
  }
  return (
    <Sheet title="Build a bowl" eyebrow="Recipe studio" wide>
      <p>
        Pick a few ingredients or leave the choices to myChef. Every suggestion
        uses your saved dietary settings.
      </p>
      {kitchen.assistant && (
        <div className="chips">
          <Choice
            selected={!ai}
            onClick={() => {
              enable(false);
              setIdeas([]);
            }}
          >
            Ingredient picker
          </Choice>
          <Choice
            selected={ai}
            onClick={() => {
              enable(true);
              setIdeas([]);
            }}
          >
            Ask AI
          </Choice>
        </div>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {ai ? (
          <>
            <label>
              Describe your bowl
              <textarea
                aria-label="Describe your bowl"
                required
                maxLength={400}
                value={message}
                onChange={(e) => type(e.target.value)}
                placeholder="Something with tofu and carrots, no peanuts"
              />
            </label>
            <small>
              Sends this request, pantry names and diet settings to OpenAI. Uses
              the server's AI allowance.
            </small>
          </>
        ) : (
          <div className="two">
            {Object.entries(catalog.options).map(([slot, choices]) => (
              <label key={slot}>
                {title(slot)}
                <select
                  value={selected[slot] || ""}
                  onChange={(e) => {
                    const copy = { ...selected };
                    if (e.target.value) copy[slot] = e.target.value;
                    else delete copy[slot];
                    select(copy);
                    setIdeas([]);
                  }}
                >
                  <option value="">Choose for me</option>
                  {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="two">
          <label>
            Time limit
            <select
              value={time}
              onChange={(e) => {
                change(+e.target.value);
                setIdeas([]);
              }}
            >
              {[15, 20, 25, 30, 45].map((t) => (
                <option value={t} key={t}>
                  {t} minutes
                </option>
              ))}
            </select>
          </label>
          {!ai && (
            <label>
              Prioritize
              <select
                value={goal}
                onChange={(e) => {
                  prefer(e.target.value);
                  setIdeas([]);
                }}
              >
                {Object.entries(goals).map(([v, label]) => (
                  <option value={v} key={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <Submit>
          <Sparkles />
          {ai ? "Compose with AI" : "Find combinations"}
        </Submit>
      </form>
      {ideas.map((r) => (
        <div key={r.id} className="inset stack">
          <button
            className="action-row"
            onClick={() => open({ kind: "recipe", recipe: r })}
          >
            <img className="thumb" src={food("bowl")} alt="" />
            <span>
              {r.name}
              <small>
                {r.prep_time_minutes} min / {r.nutrition?.protein} g protein /{" "}
                {money(r.cost_cents)} est.
              </small>
            </span>
            <ChevronRight />
          </button>
          <div className="actions">
            <button
              className="primary"
              onClick={() => open({ kind: "schedule", recipe: r })}
            >
              Add to plan
            </button>
            <button
              className="secondary"
              onClick={() =>
                void run(
                  async () => {
                    await api(path + "/studio/save", "POST", {
                      recipe_id: r.id,
                    });
                    await refresh();
                  },
                  () => {
                    close();
                    notify("Saved your bowl to favorites.");
                  },
                )
              }
            >
              <Bookmark />
              Save bowl
            </button>
          </div>
        </div>
      ))}
    </Sheet>
  );
}
