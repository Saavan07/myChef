import { food } from "./api";
import { useState } from "react";
import {
  Plus,
  ShoppingBasket,
  Store,
  NotebookTabs,
  Share2,
  Trash2,
  Carrot,
  Check,
  ChevronRight,
  Search,
  MapPin,
  Copy,
  PenLine,
  ArrowUpRight,
  PackageCheck,
  Printer,
  Star,
} from "lucide-react";
import { Empty, Sheet, Row, Submit, useSigned } from "./context";
import { api } from "./api";
import { PlanPicker } from "./planner";
import {
  measure,
  title,
  money,
  type ListItem,
  type Ingredient,
  type PantryItem,
  type Observation,
  type Receipt,
} from "./model";

function Units({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { catalog } = useSigned();
  return (
    <label>
      Unit
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {catalog.units.map((x) => (
          <option key={x} value={x}>
            {x === "count" ? "each" : x}
          </option>
        ))}
      </select>
    </label>
  );
}
function Inputs({
  name,
  change,
  value,
  quantity,
  unit,
  select,
  disabled = false,
}: {
  name: string;
  change: (v: string) => void;
  value: string;
  quantity: (v: string) => void;
  unit: string;
  select: (v: string) => void;
  disabled?: boolean;
}) {
  const { catalog } = useSigned();
  const ingredients = [
    ...new Set(
      catalog.recipes.flatMap((r) => r.ingredients.map((i) => i.name)),
    ),
  ].sort();
  return (
    <>
      <label>
        Ingredient
        <input
          list="ingredients"
          required
          maxLength={80}
          value={name}
          disabled={disabled}
          onChange={(e) => {
            change(e.target.value);
            const found = catalog.recipes
              .flatMap((r) => r.ingredients)
              .find((i) => i.name === e.target.value.trim().toLowerCase());
            if (found) select(found.unit);
          }}
          placeholder="e.g. rice"
        />
      </label>
      <datalist id="ingredients">
        {ingredients.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <div className="two">
        <label>
          Quantity
          <input
            required
            type="number"
            inputMode="decimal"
            min="0.001"
            max="100000"
            step="any"
            value={value}
            onChange={(e) => quantity(e.target.value)}
          />
        </label>
        <Units value={unit} onChange={select} />
      </div>
    </>
  );
}
export function ItemForm({
  extra,
  item,
}: {
  extra?: boolean;
  item?: PantryItem;
}) {
  const { kitchen: k, path, save, close } = useSigned();
  const [first, prioritize] = useState(item?.use_first ?? false);
  const [name, change] = useState(item?.name || ""),
    [unit, select] = useState(item?.unit || "count"),
    [value, quantity] = useState(item?.quantity?.toString() || "1");
  function submit() {
    const payload = {
      name,
      quantity: +value,
      unit,
      ...(!extra && { use_first: first }),
      pantry_revision: k.pantry_revision,
    };
    save(
      path +
        (extra
          ? "/shopping-list/manual"
          : item
            ? "/pantry/" + item.id
            : "/pantry"),
      item ? "PATCH" : "POST",
      payload,
      extra ? "Added to shopping list." : "Pantry updated.",
      close,
    );
  }
  return (
    <Sheet
      title={
        extra
          ? "Add a shopping extra"
          : item
            ? "Edit " + item.name
            : "Add to pantry"
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {item && item.quantity !== null ? (
          <label>
            Amount remaining ({item.unit === "count" ? "each" : item.unit})
            <input
              type="number"
              min="0"
              max="100000"
              step="any"
              required
              value={value}
              onChange={(e) => quantity(e.target.value)}
            />
          </label>
        ) : (
          <Inputs
            {...{ name, change, value, quantity, unit, select }}
            disabled={!!item}
          />
        )}
        <small>
          {extra
            ? "Extras are independent of your pantry and appear on every shopping list until you buy or remove them."
            : "Use a recipe's unit when possible. Weight and volume stay separate."}
        </small>
        {!extra && (
          <label className="check">
            <input
              type="checkbox"
              checked={first}
              onChange={(e) => prioritize(e.target.checked)}
            />
            Use first when planning
          </label>
        )}
        <Submit>{item ? "Save amount" : "Add item"}</Submit>
        {item && (
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm("Remove " + item.name + " from your pantry?"))
                save(
                  path + "/pantry/" + item.id,
                  "PATCH",
                  { quantity: 0, pantry_revision: k.pantry_revision },
                  "Pantry item removed.",
                  close,
                );
            }}
          >
            <Trash2 />
            Remove item
          </button>
        )}
      </form>
    </Sheet>
  );
}
type StockPreview = {
  preview_id: string;
  rows: (Ingredient & {
    key: string;
    after: number;
    after_unit: string;
    use_first: boolean;
  })[];
};
export function StockList() {
  const { kitchen: k, run, path, save, close, busy } = useSigned();
  const [text, write] = useState("");
  const [result, show] = useState<StockPreview>();
  const [first, prioritize] = useState<string[]>([]);
  const [revision] = useState(k.pantry_revision);
  function next() {
    const data = { text, pantry_revision: revision };
    if (result) {
      save(
        path + "/pantry/stock",
        "POST",
        { ...data, preview_id: result.preview_id, use_first: first },
        "Pantry updated. Your shopping list is up to date.",
        close,
      );
    } else {
      void run(
        () => api<StockPreview>(path + "/pantry/preview", "POST", data),
        (r) => {
          show(r);
          prioritize(r.rows.filter((i) => i.use_first).map((i) => i.key));
        },
      );
    }
  }
  return (
    <Sheet title="Stock your pantry">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {!result ? (
          <>
            <p>
              Paste up to 40 measured ingredients, one per line or separated by
              commas. Use dry amounts for grains and net weights for canned
              beans.
            </p>
            <label>
              Ingredients on hand
              <textarea
                rows={6}
                value={text}
                maxLength={2200}
                placeholder={
                  "1 1/2 cups rice\n2 cups spinach\n4 eggs\n15 oz black beans"
                }
                onChange={(e) => write(e.target.value)}
                required
                disabled={busy}
              />
            </label>
            <small>
              Use Add ingredient for foods outside the recipe collection. Review
              each amount before saving.
            </small>
            <Submit disabled={!text.trim()}>Review amounts</Submit>
          </>
        ) : (
          <>
            <p>
              These amounts will be added to your current stock. Check any foods
              you want to use first when planning.
            </p>
            {result.rows.map((i) => (
              <label key={i.key} className="check">
                <input
                  type="checkbox"
                  aria-label={"Use " + i.name + " first"}
                  checked={first.includes(i.key)}
                  onChange={(e) =>
                    prioritize(
                      e.target.checked
                        ? [...first, i.key]
                        : first.filter((v) => v !== i.key),
                    )
                  }
                />
                <span>
                  {title(i.name)}
                  <small>
                    Add {measure(i)} /{" "}
                    {measure({ ...i, quantity: i.after, unit: i.after_unit })}{" "}
                    on hand after saving
                  </small>
                </span>
              </label>
            ))}
            <small>
              Priority affects new suggestions. Saved meals and dietary settings
              stay in place.
            </small>
            <Submit>Add to pantry</Submit>
            <button
              type="button"
              className="link"
              onClick={() => show(undefined)}
            >
              Edit list
            </button>
          </>
        )}
      </form>
    </Sheet>
  );
}
export function Pantry() {
  const { kitchen: k, open, go } = useSigned();
  const [query, search] = useState("");
  const items = k.pantry
    .filter((i) => i.name.toLowerCase().includes(query.toLowerCase()))
    .sort(
      (a, b) =>
        Number(!!b.use_first) - Number(!!a.use_first) ||
        a.name.localeCompare(b.name),
    );
  const suggestions = k.recipes
    .filter((r) => !r.shared_only && r.eligible && r.pantry_percent > 0)
    .sort(
      (a, b) =>
        (b.priority?.length || 0) - (a.priority?.length || 0) ||
        b.pantry_percent - a.pantry_percent,
    )
    .slice(0, 4);
  return (
    <div className="page-stack">
      <div className="toolbar">
        <label className="search-box">
          <Search />
          <input
            aria-label="Search pantry"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Find an ingredient"
          />
        </label>
        <div className="actions">
          <button
            className="secondary"
            onClick={() => open({ kind: "settings" })}
          >
            Dietary settings
          </button>
          <button
            className="secondary"
            onClick={() => open({ kind: "stockList" })}
          >
            <NotebookTabs />
            Add several
          </button>
          <button className="primary" onClick={() => open({ kind: "pantry" })}>
            <Plus />
            Add ingredient
          </button>
        </div>
      </div>
      <div className="plan-columns">
        <section className="inset">
          <div className="section-heading">
            <h2>On hand</h2>
            <span>{items.length} items</span>
          </div>
          {items.length ? (
            items.map((i) => (
              <Row
                key={i.id}
                icon={<Carrot />}
                label={title(i.name)}
                detail={
                  i.quantity == null
                    ? "Add a measured amount"
                    : measure({ ...i, quantity: i.quantity }) +
                      (i.unit === "count" ? " each" : "") +
                      (i.use_first ? " / Use first" : "")
                }
                onClick={() => open({ kind: "pantry", item: i })}
              />
            ))
          ) : (
            <Empty
              heading={query ? "Nothing matches" : "What's in your kitchen?"}
              icon={<Carrot />}
            >
              Add the ingredients you have. Only missing amounts go on the
              shopping list.
            </Empty>
          )}
        </section>
        <div className="stack side-blocks">
          <div className="dark-card">
            <h3>Cook with what you have</h3>
            <p>
              Start with what’s on hand. myChef can fill in the rest of the
              bowl.
            </p>
            <button
              className="hero-btn"
              onClick={() => open({ kind: "studio" })}
            >
              Build a bowl
              <ArrowUpRight />
            </button>
          </div>
          {suggestions.length > 0 && (
            <section className="inset">
              <h3>Pantry matches</h3>
              {suggestions.map((r) => (
                <Row
                  key={r.id}
                  label={r.name}
                  detail={
                    r.priority?.length
                      ? "Uses " + r.priority.join(", ")
                      : r.pantry_percent + "% by ingredient coverage"
                  }
                  icon={<img className="thumb" src={food(r.image)} alt="" />}
                  onClick={() => open({ kind: "recipe", recipe: r })}
                />
              ))}
            </section>
          )}
          <button className="secondary" onClick={() => go("Shopping")}>
            <ShoppingBasket />
            Shopping list
          </button>
        </div>
      </div>
    </div>
  );
}
function ShoppingRow({ item: i }: { item: ListItem }) {
  const { save, run, refresh, kitchen, path, planPath, busy } = useSigned();
  const [pending, show] = useState<boolean | null>(null);
  const checked = pending ?? i.checked;
  function check(next: boolean) {
    show(next);
    void run(async () => {
      await api(planPath + "/shopping-list", "PATCH", {
        key: i.key,
        checked: next,
        version: kitchen.plan!.version,
      });
      await refresh();
    }).finally(() => show(null));
  }
  return (
    <div className={"shopping-row" + (checked ? " checked" : "")}>
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => check(e.target.checked)}
        />
        <span>
          {title(i.name)}
          <small>{i.sources.join(", ")}</small>
        </span>
      </label>
      <div className="align-end">
        <b>{measure(i)}</b>
        <small>
          {i.unavailable
            ? "Out of stock"
            : money(i.cents) + (i.source === "example" ? " est." : "")}
        </small>
        {i.packages != null && (
          <small>
            {i.packages} {i.packages === 1 ? "pack" : "packs"} at{" "}
            {money(i.pack_cents ?? null)}
          </small>
        )}
      </div>
      {i.manual && (
        <button
          className="icon"
          disabled={busy}
          aria-label={"Remove extra " + i.name}
          onClick={() =>
            save(
              path + "/shopping-list/manual/" + i.id,
              "DELETE",
              undefined,
              "Extra removed.",
            )
          }
        >
          <Trash2 />
        </button>
      )}
    </div>
  );
}
function ReceiptField({
  value,
  set,
}: {
  value: string;
  set: (s: string) => void;
}) {
  return (
    <label>
      Receipt total ($)
      <input
        type="number"
        inputMode="decimal"
        min="0"
        max="10000"
        step=".01"
        placeholder="Optional"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <small>
        Include the full cost of the items you selected. Leave blank if unknown.
      </small>
    </label>
  );
}
const totalCents = (dollars: string) =>
  dollars === "" ? null : Math.round(Number(dollars) * 100);
function Trip({ receipt }: { receipt: Receipt }) {
  const { planPath, kitchen, save, busy } = useSigned();
  const [amount, set] = useState<string | null>(null);
  return (
    <div className="simple-row">
      <b>{new Date(receipt.recorded_at).toLocaleString()}</b>
      <p>{receipt.items.map((i) => measure(i) + " " + i.name).join(", ")}</p>
      {amount == null ? (
        <button
          className="link"
          onClick={() =>
            set(
              receipt.total_cents == null
                ? ""
                : (receipt.total_cents / 100).toFixed(2),
            )
          }
        >
          <PenLine />
          {receipt.total_cents == null
            ? "Add total"
            : "Edit total " + money(receipt.total_cents)}
        </button>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            save(
              planPath,
              "PATCH",
              {
                action: "receipt",
                version: kitchen.plan!.version,
                receipt_id: receipt.id,
                total_cents: totalCents(amount),
              },
              "Receipt updated.",
              () => set(null),
            );
          }}
        >
          <ReceiptField value={amount} set={set} />
          <div className="actions">
            <button className="secondary" disabled={busy}>
              Save total
            </button>
            <button type="button" className="link" onClick={() => set(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
export function Shopping() {
  const {
    kitchen: k,
    open,
    go,
    run,
    notify,
    save,
    planPath,
    busy,
  } = useSigned();
  const p = k.plan,
    list = k.list;
  const items = list?.shopping_list_items || [],
    count = items.filter((i) => i.checked).length;
  const [hide, change] = useState(false);
  const aisles = [
    ...new Set(items.map((i) => (i.manual ? "Extras" : i.aisle))),
  ].sort();
  const estimate = list?.estimate;
  const chooseStore = (store: string | null) =>
    p &&
    save(
      planPath,
      "PATCH",
      { action: "store", version: p.version, store },
      "Updated prices. Your dinners and checkmarks stayed the same.",
    );
  const spending = list?.spending;
  const projected = spending?.projected_cents ?? estimate?.cents ?? 0;
  const partial = spending?.partial ?? Boolean(estimate?.unpriced);
  const over = p?.budget_cents != null && p.budget_cents < projected;
  const copy = () =>
    void run(
      () =>
        navigator.clipboard.writeText(
          items
            .map(
              (i) => (i.checked ? "[x] " : "[ ] ") + measure(i) + " " + i.name,
            )
            .join("\n"),
        ),
      () => notify("Copied grocery list."),
    );
  return (
    <div className="page-stack">
      <div className="toolbar">
        {p ? <PlanPicker /> : <span />}
        <div className="actions">
          <button className="secondary" onClick={() => open({ kind: "price" })}>
            <NotebookTabs />
            Price book
          </button>
          <button
            className="secondary"
            onClick={() => open({ kind: "stores" })}
          >
            <MapPin />
            Stores
          </button>
          {p && (
            <button className="primary" onClick={() => open({ kind: "extra" })}>
              <Plus />
              Add extra
            </button>
          )}
        </div>
      </div>
      {!p || !list ? (
        <Empty
          heading="Plan dinner first"
          icon={<ShoppingBasket />}
          action={
            <button
              className="primary"
              onClick={() => open({ kind: "planner" })}
            >
              Make a plan
            </button>
          }
        >
          Your shopping list will combine ingredients and subtract what you
          have.
        </Empty>
      ) : list.warnings.length ? (
        <div className="inset stack">
          {list.warnings.map((w) => (
            <p className="warning" key={w}>
              {w}
            </p>
          ))}
          <button className="primary" onClick={() => go("Planner")}>
            Review dinners
          </button>
        </div>
      ) : (
        <>
          <div className="plan-columns shopping">
            <section className="stack">
              <div className="inset stack">
                <div className="between">
                  <h2>
                    {count} of {items.length} checked
                  </h2>
                  <div className="actions">
                    {items.length > 0 && (
                      <>
                        <button
                          className="icon"
                          aria-label="Copy list"
                          onClick={copy}
                        >
                          <Copy />
                        </button>
                        <button
                          className="icon"
                          aria-label="Print list"
                          onClick={() => window.print()}
                        >
                          <Printer />
                        </button>
                      </>
                    )}
                    {!k.guest && (
                      <button
                        className="secondary"
                        onClick={() =>
                          open({ kind: "share", type: "shopping", plan: p })
                        }
                      >
                        <Share2 />
                        Share
                      </button>
                    )}
                  </div>
                </div>
                <progress
                  max={items.length || 1}
                  value={count}
                  aria-label="Items checked"
                />
                <div className="between">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={hide}
                      onChange={(e) => change(e.target.checked)}
                    />
                    Hide checked
                  </label>
                  <button
                    className="primary"
                    disabled={!count}
                    onClick={() => open({ kind: "buy" })}
                  >
                    <PackageCheck />
                    Review purchases
                  </button>
                </div>
              </div>
              {aisles.map((group) => {
                const rows = items.filter(
                  (i) =>
                    (i.manual ? "Extras" : i.aisle) === group &&
                    (!hide || !i.checked),
                );
                if (!rows.length) return null;
                return (
                  <div className="inset" key={group}>
                    <h3>{group}</h3>
                    {rows.map((item) => (
                      <ShoppingRow key={item.key} item={item} />
                    ))}
                  </div>
                );
              })}
              {!items.length || (hide && count === items.length) ? (
                <Empty
                  icon={<Check />}
                  heading={count ? "All items checked" : "Nothing left to buy"}
                >
                  {count
                    ? "Review purchases to add them to your pantry."
                    : "Your plan is covered. Add any extras you want to pick up."}
                </Empty>
              ) : null}
              {list.already_have_items.length > 0 && (
                <details className="inset">
                  <summary>
                    Covered by your pantry ({list.already_have_items.length})
                  </summary>
                  {list.already_have_items.map((i) => (
                    <div className="between simple-row" key={i.key}>
                      <span>{title(i.name)}</span>
                      <b>{measure(i)}</b>
                    </div>
                  ))}
                </details>
              )}
              {!!p.purchases?.length && (
                <details className="inset">
                  <summary>Purchase history</summary>
                  {p.purchases
                    .slice()
                    .reverse()
                    .map((receipt) => (
                      <Trip key={receipt.id} receipt={receipt} />
                    ))}
                </details>
              )}
            </section>
            <div className="stack side-blocks">
              {estimate && (
                <div className="dark-card">
                  <p className="eyebrow">
                    {p.purchases?.length
                      ? "Still to buy (est.)"
                      : "Estimated groceries"}
                  </p>
                  <h2>
                    {money(estimate.cents)}
                    {estimate.unpriced ? " +" : ""}
                  </h2>
                  <p>
                    {estimate.store || "Example prices"}
                    {estimate.unpriced
                      ? " / " + estimate.unpriced + " unpriced"
                      : ""}
                    {estimate.unavailable
                      ? " / " + estimate.unavailable + " out of stock"
                      : ""}
                  </p>
                  {estimate.package_total != null && estimate.recorded > 0 && (
                    <p>{money(estimate.package_total)} for whole packages</p>
                  )}
                  {!!p.purchases?.length && spending && (
                    <>
                      <p>
                        <b>
                          {money(spending.spent_cents)} spent
                          {spending.missing_totals > 0
                            ? " so far (partial)"
                            : ""}
                        </b>{" "}
                        · {money(projected)} projected
                        {partial ? " (partial)" : ""}
                      </p>
                      {spending.missing_totals > 0 && (
                        <p>
                          Missing {spending.missing_totals}{" "}
                          {spending.missing_totals === 1 ? "total" : "totals"}.
                          Add in Purchase history.
                        </p>
                      )}
                    </>
                  )}
                  {p.budget_cents != null && (
                    <p>
                      {over ? "Over" : "Target"} {money(p.budget_cents)}
                      {over
                        ? (partial ? " by at least " : " by ") +
                          money(projected - p.budget_cents)
                        : ""}
                    </p>
                  )}
                  <small>
                    For the quantities listed. {estimate.examples} example
                    prices and {estimate.recorded} recorded prices. Whole
                    packages may cost more.
                  </small>
                </div>
              )}
              {estimate &&
                !estimate.unpriced &&
                estimate.cents > 0 &&
                p.entries.some(
                  (e) =>
                    e.kind === "cook" &&
                    !e.locked &&
                    !p.completions?.[e.id] &&
                    !p.progress?.[e.id],
                ) && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => open({ kind: "helper", savings: true })}
                  >
                    Find a cheaper swap
                    <ChevronRight />
                  </button>
                )}
              <div className="inset stack">
                <h3>Compare stores</h3>
                {p.store && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => chooseStore(null)}
                  >
                    Use example prices
                  </button>
                )}
                {list.comparisons.map((q) => (
                  <div className="stack" key={q.store}>
                    <div className="between">
                      <b>{q.store}</b>
                      <b>
                        {money(q.cents)}
                        {q.unpriced ? " +" : ""}
                      </b>
                    </div>
                    <small>
                      {q.recorded} recorded / {q.examples} example /{" "}
                      {q.unpriced} missing
                      {q.package_total != null
                        ? " / " + money(q.package_total) + " for packages"
                        : ""}
                      {q.unavailable
                        ? " / " + q.unavailable + " unavailable"
                        : ""}
                    </small>
                    {q.store === p.store ? (
                      <b>Using these prices</b>
                    ) : (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => chooseStore(q.store)}
                      >
                        Use {q.store} prices
                      </button>
                    )}
                  </div>
                ))}
                <p>
                  Compare prices you’ve seen in stores. Availability and prices
                  are your own observations.
                </p>
                <button
                  className="link"
                  onClick={() => open({ kind: "price" })}
                >
                  Update price book
                  <ChevronRight />
                </button>
              </div>
              <button className="secondary" onClick={() => go("Pantry")}>
                <Carrot />
                View pantry
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
export function Purchases() {
  const { kitchen: k, planPath, close, run, notify, refresh } = useSigned();
  const [review] = useState(() => ({
    items: k.list!.shopping_list_items.filter((i) => i.checked),
    version: k.plan!.version,
    pantry_revision: k.pantry_revision,
    operation_id: crypto.randomUUID(),
  }));
  const [qty, set] = useState(() =>
    review.items.map((i) => String(i.quantity)),
  );
  const [omit, skip] = useState<number[]>([]);
  const [amount, setAmount] = useState("");
  function purchase() {
    const items = review.items.flatMap((i, n) =>
      omit.includes(n) ? [] : [{ key: i.key, quantity: +qty[n] }],
    );
    void run(
      async () => {
        await api(planPath + "/purchases", "POST", {
          ...review,
          items,
          total_cents: totalCents(amount),
        });
        await refresh();
      },
      () => {
        close();
        notify("Purchases added to your pantry.");
      },
    );
  }
  return (
    <Sheet title="Review purchases">
      <p>
        Enter the amounts you actually bought. Only included items will go into
        your pantry.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          purchase();
        }}
      >
        {review.items.map((i, n) => (
          <div className="amount-row" key={i.key}>
            <label className="check">
              <input
                type="checkbox"
                checked={!omit.includes(n)}
                onChange={(e) =>
                  skip(
                    e.target.checked
                      ? omit.filter((x) => x !== n)
                      : [...omit, n],
                  )
                }
              />
              {title(i.name)}
              {i.manual ? " (extra)" : ""}
            </label>
            <label>
              {i.unit === "count" ? "each" : i.unit}
              <input
                aria-label={"Bought " + i.name}
                type="number"
                inputMode="decimal"
                value={qty[n]}
                step="any"
                min=".001"
                max="100000"
                disabled={omit.includes(n)}
                required
                onChange={(e) =>
                  set(qty.map((v, j) => (n === j ? e.target.value : v)))
                }
              />
            </label>
          </div>
        ))}
        <ReceiptField value={amount} set={setAmount} />
        <Submit disabled={omit.length === review.items.length}>
          Add to pantry
        </Submit>
      </form>
    </Sheet>
  );
}
export function PriceBook() {
  const { kitchen: k, path, save, run, refresh, notify } = useSigned();
  const [name, change] = useState(""),
    [unit, select] = useState("count"),
    [value, quantity] = useState("1"),
    [store, setStore] = useState(k.prices[0]?.store || ""),
    [cost, price] = useState(""),
    [stock, setStock] = useState("available");
  function submit() {
    void run(
      async () => {
        await api(path + "/price-book", "POST", {
          name,
          quantity: +value,
          unit,
          store,
          cents: stock === "available" ? Math.round(+cost * 100) : null,
          stock,
        });
        await refresh();
      },
      () => {
        notify("Store observation saved.");
        change("");
        price("");
        quantity("1");
      },
    );
  }
  function edit(p: Observation) {
    change(p.name);
    select(p.unit);
    quantity(String(p.quantity));
    setStore(p.store);
    price(p.cents ? String(p.cents / 100) : "");
    setStock(p.stock);
    document.querySelector(".sheet-content")?.scrollIntoView();
  }
  return (
    <Sheet title="Price book">
      <p>
        Record a package size and price in USD, or mark an item unavailable. New
        observations replace the previous one at that store for compatible
        units.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label>
          Store name
          <input
            value={store}
            onChange={(e) => setStore(e.target.value)}
            placeholder="Your local market"
            required
            maxLength={50}
            list="stores"
          />
        </label>
        <datalist id="stores">
          {[...new Set(k.prices.map((p) => p.store))].map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <Inputs {...{ name, change, value, quantity, unit, select }} />
        <div className="two">
          <label>
            Availability
            <select value={stock} onChange={(e) => setStock(e.target.value)}>
              <option value="available">In stock</option>
              <option value="unavailable">Out of stock</option>
            </select>
          </label>
          {stock === "available" && (
            <label>
              Package price ($)
              <input
                required
                value={cost}
                type="number"
                inputMode="decimal"
                min=".01"
                step=".01"
                max="10000"
                placeholder="3.99"
                onChange={(e) => price(e.target.value)}
              />
            </label>
          )}
        </div>
        <Submit>Save observation</Submit>
      </form>
      {k.prices.map((p) => (
        <div className="between" key={p.id}>
          <button className="action-row" onClick={() => edit(p)}>
            <PenLine />
            <span>
              {title(p.name)} / {p.store}
              <small>
                {measure(p)} / {p.cents ? money(p.cents) : "Unavailable"} /{" "}
                {new Date(p.recorded_at).toLocaleDateString()}
              </small>
            </span>
          </button>
          <button
            className="icon"
            aria-label={"Remove " + p.name + " price"}
            onClick={() =>
              save(
                path + "/price-book/" + p.id,
                "DELETE",
                undefined,
                "Price removed.",
              )
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </Sheet>
  );
}
type Place = {
  name: string;
  store_id: string;
  distance_miles: number;
  latitude: number;
  longitude: number;
  average_rating: number | null;
  review_count: number;
};
type Review = {
  username: string;
  user_id: string;
  rating: number;
  comment: string;
};
export function Stores() {
  const { kitchen: k, run, notify } = useSigned();
  const [query, input] = useState(""),
    [stores, results] = useState<Place[] | null>(null),
    [store, pick] = useState<Place | null>(null),
    [reviews, show] = useState<Review[]>([]),
    [comment, write] = useState(""),
    [rating, rate] = useState(5);
  function load(place: Place) {
    if (!place.review_count) {
      pick(place);
      show([]);
      write("");
      return;
    }
    void run(
      () =>
        api<{ reviews: Review[] }>("/stores/" + place.store_id + "/reviews"),
      (data) => {
        pick(place);
        show(data.reviews);
        write("");
      },
    );
  }
  function review(remove = false) {
    if (!store) return;
    void run(
      () =>
        api<{ reviews: Review[]; store: Place }>(
          "/stores/" +
            store.store_id +
            "/reviews" +
            (remove ? "/" + k.user_id : ""),
          remove ? "DELETE" : "POST",
          remove
            ? undefined
            : {
                rating,
                comment,
                latitude: store.latitude,
                longitude: store.longitude,
                store_name: store.name,
              },
        ),
      (data) => {
        show(data.reviews);
        write("");
        pick(data.store);
        results(
          stores?.map((p) =>
            p.store_id === store.store_id
              ? { ...p, review_count: data.store.review_count }
              : p,
          ) ?? [],
        );
        notify(remove ? "Review removed." : "Review saved.");
      },
    );
  }
  return (
    <Sheet title="Find groceries">
      <label>
        Campus, city or ZIP code
        <input
          type="search"
          placeholder="Urbana, IL"
          value={query}
          onChange={(e) => input(e.target.value)}
        />
      </label>
      <div className="actions">
        <a
          className="secondary"
          target="_blank"
          rel="noopener noreferrer"
          href={
            "https://maps.apple.com/?q=" +
            encodeURIComponent("groceries " + query)
          }
        >
          <MapPin />
          Open Maps <ArrowUpRight />
        </a>
        {k.stores && (
          <button
            className="primary"
            disabled={!query.trim()}
            onClick={() =>
              void run(
                () =>
                  api<{ stores: Place[] }>("/stores/nearby", "POST", {
                    location_query: query,
                  }),
                (r) => {
                  results(r.stores);
                  pick(null);
                },
              )
            }
          >
            Search with Google Places
          </button>
        )}
      </div>
      <small>
        Maps opens outside myChef.{" "}
        {k.stores
          ? "An in-app search sends your location query to Google Places."
          : "The optional in-app Places connection is off."}{" "}
        Neither reports live prices here.
      </small>
      {stores?.length === 0 && <p>No results. Try a nearby town.</p>}
      {stores?.map((p) => (
        <Row
          key={p.store_id}
          icon={<Store />}
          label={p.name}
          detail={p.distance_miles + " mi / " + p.review_count + " reviews"}
          onClick={() => load(p)}
        />
      ))}
      {store && (
        <div className="inset stack">
          <h3>{store.name}</h3>
          {reviews.map((r) => (
            <div key={r.user_id}>
              <b>
                {r.username} / {r.rating} stars
              </b>
              <p>{r.comment}</p>
              {r.user_id === k.user_id && (
                <button className="link" onClick={() => review(true)}>
                  Remove review
                </button>
              )}
            </div>
          ))}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              review();
            }}
          >
            <label>
              Rating
              <select value={rating} onChange={(e) => rate(+e.target.value)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} stars
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review visible to signed-in cooks
              <textarea
                required
                maxLength={2000}
                value={comment}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <Submit>
              <Star />
              Save review
            </Submit>
          </form>
        </div>
      )}
    </Sheet>
  );
}
