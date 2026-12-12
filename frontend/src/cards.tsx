import { useState } from "react";
import { CodeImage, ReadImage } from "./meal-card";
import { ArrowRight, Copy, Share2, Inbox, Leaf } from "lucide-react";
import { api, food } from "./api";
import { type Recipe, type Plan, today, money } from "./model";
import { Sheet, Stepper, Submit, useApp, useSigned } from "./context";

type Week = {
  days: number;
  servings: number;
  max_minutes: number;
  leftovers: boolean;
  pattern?: string;
  recipe_ids: string[];
};
type Preview = {
  kind: "recipe" | "plan";
  allowed: boolean;
  plan: Omit<Week, "recipe_ids"> | null;
  servings: number;
  preview_id: string;
  total_cents: number | null;
  items: string[];
  rows: {
    dish: Recipe;
    original: string;
    conflict: boolean;
    changed: boolean;
  }[];
};
type Request = {
  code: string;
  plan_id?: string;
  adapt: boolean;
  local_date: string;
  start_date: string;
  servings?: number;
  operation_id: string;
};

export function codeForWeek(p: Week) {
  return [
    "MC1",
    "W",
    p.days,
    p.servings,
    p.max_minutes,
    p.pattern && p.leftovers && p.pattern !== "cl".repeat(4).slice(0, p.days)
      ? p.pattern
      : p.leftovers
        ? 1
        : 0,
    p.recipe_ids.join(","),
  ].join("/");
}
export function planCode(p: Plan) {
  return codeForWeek({
    ...p,
    days: p.entries.length,
    pattern: p.entries.map((e) => (e.kind === "leftover" ? "l" : "c")).join(""),
    leftovers: p.entries.some((e) => e.kind === "leftover"),
    recipe_ids: p.entries
      .filter((e) => e.kind === "cook")
      .map((e) => e.recipe_id),
  });
}
export function ReceiveCode() {
  const { open } = useApp();
  return (
    <button className="primary" onClick={() => open({ kind: "portable" })}>
      <Inbox />
      Open a code
    </button>
  );
}
export function SendCode({ code, title }: { code: string; title: string }) {
  const [note, notify] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      notify("Code copied. Paste it into a message.");
    } catch {
      document.querySelector<HTMLTextAreaElement>("#portable-code")?.select();
      notify("Copy the selected code to share it.");
    }
  }
  return (
    <Sheet title={title} eyebrow="Share a copy">
      <p>
        Send this code to a friend. In myChef, open Friends, choose Open a code
        and paste it there.
      </p>
      <CodeImage code={code} />
      <div className="stack">
        <label htmlFor="portable-code">myChef code</label>
        <textarea
          id="portable-code"
          readOnly
          rows={code.length > 60 ? 5 : 2}
          value={code}
          onFocus={(e) => e.target.select()}
        />
      </div>
      <small>
        {code.startsWith("MC1/W/")
          ? "This includes the dishes, number of people, cooking time limit and leftover schedule. Your dates, pantry, prices and personal settings stay private."
          : "This identifies the recipe and any ingredient swap. No photo, journal notes or account details are included."}{" "}
        Anyone who has the code can use it.
      </small>
      <div className="actions">
        <button className="primary" onClick={copy}>
          <Copy />
          Copy code
        </button>
        {typeof navigator.share === "function" && (
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.share({ text: code });
              } catch (e) {
                if ((e as Error).name !== "AbortError")
                  notify("Use Copy code to send it instead.");
              }
            }}
          >
            <Share2 />
            Share code
          </button>
        )}
      </div>
      {note && <p role="status">{note}</p>}
    </Sheet>
  );
}
export function ReadCode({ initial = "" }: { initial?: string }) {
  const { open, run, path, notify, refresh, go, busy, kitchen } = useSigned();
  const [code, set] = useState(initial);
  const [start, date] = useState(today());
  const [people, resize] = useState<number>();
  const [adapt, adjust] = useState(Boolean(initial));
  const [result, setResult] = useState<{
    preview: Preview;
    request: Request;
  } | null>(null);
  const week = code.trim().startsWith("MC1/W/");
  const servings =
    people ??
    (week && /^[1-8]$/.test(code.trim().split("/")[3])
      ? Number(code.trim().split("/")[3])
      : 2);
  const preview = result?.preview;
  function review(fit: boolean) {
    adjust(fit);
    setResult(null);
    const request: Request = {
      code: code.trim(),
      plan_id: kitchen.plan?.id,
      adapt: fit,
      local_date: today(),
      start_date: start,
      servings: week ? servings : undefined,
      operation_id: crypto.randomUUID(),
    };
    void run(
      () => api<Preview>(path + "/cards/preview", "POST", request),
      (data) => setResult({ preview: data, request }),
    );
  }
  function save() {
    if (!result?.preview.allowed) return;
    void run(
      async () => {
        const receipt = await api<{ plan_id?: string; recipe_id?: string }>(
          path + "/cards/save",
          "POST",
          { ...result.request, preview_id: result.preview.preview_id },
        );
        await refresh(receipt.plan_id);
        return receipt;
      },
      (saved) => {
        if (saved.plan_id) {
          go("Planner");
          notify("Plan copied. Your shopping list is ready.");
        } else {
          go("Recipes");
          notify("Recipe saved to favorites.");
        }
      },
    );
  }
  return (
    <Sheet
      title={initial ? "Adapt for my kitchen" : "Open a code"}
      eyebrow="Friends"
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          review(adapt);
        }}
      >
        {!initial && (
          <ReadImage
            disabled={busy}
            setCode={(value) => {
              set(value);
              setResult(null);
              resize(undefined);
              adjust(false);
            }}
          />
        )}
        {!initial && (
          <label>
            myChef code
            <textarea
              aria-label="myChef code"
              required
              disabled={busy}
              rows={2}
              maxLength={650}
              value={code}
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="MC1/R/d1"
              onChange={(e) => {
                set(e.target.value);
                setResult(null);
                resize(undefined);
                adjust(false);
              }}
            />
          </label>
        )}
        {week && (
          <div className="two">
            <label>
              Start date
              <input
                type="date"
                disabled={busy}
                required
                min={today()}
                value={start}
                onChange={(e) => {
                  date(e.target.value);
                  setResult(null);
                }}
              />
            </label>
            <div className="stack">
              <b>People</b>
              <Stepper
                disabled={busy}
                value={servings}
                set={(n) => {
                  resize(n);
                  setResult(null);
                }}
                label="people"
              />
            </div>
          </div>
        )}
        <small>
          Review ingredients and dietary matches before saving. Your existing
          plans stay as they are.
        </small>
        <Submit disabled={!code.trim()}>
          {adapt ? "Preview alternatives" : "Preview code"} <ArrowRight />
        </Submit>
      </form>
      {preview && (
        <section className="stack">
          {preview.plan && (
            <h3>
              {preview.plan.days}{" "}
              {preview.plan.days === 1 ? "dinner" : "dinners"} for{" "}
              {preview.servings}
              {preview.plan.leftovers ? " with leftovers" : ""}
            </h3>
          )}
          {preview.rows.map(({ dish, changed, original }, index) => (
            <div key={index} className="inset stack">
              {changed && (
                <small>
                  <b>Replaces {original}</b> to fit your settings
                </small>
              )}
              <button
                className="plan-dish"
                onClick={() => open({ kind: "recipe", recipe: dish })}
              >
                <img className="thumb" src={food(dish.image)} alt="" />
                <span>
                  {dish.name}
                  <small>
                    {dish.prep_time_minutes} min / {dish.cuisine}
                  </small>
                </span>
                <ArrowRight />
              </button>
              <small>{dish.ingredients.map((i) => i.name).join(", ")}</small>
              {dish.matches_diet === false && (
                <p className="warning">Conflicts with your dietary settings.</p>
              )}
            </div>
          ))}
          {!preview.allowed &&
            (!adapt &&
            preview.rows.every((x) => x.dish.meal_type === "dinner") ? (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => review(true)}
              >
                <Leaf />
                Suggest replacements
              </button>
            ) : (
              <p className="warning">
                This copy can't be saved. No matching version was found. Your
                current plan is unchanged.
              </p>
            ))}
          {preview.allowed && (
            <>
              {preview.plan && (
                <details className="helper-changes">
                  <summary>
                    {preview.total_cents != null
                      ? money(preview.total_cents) + " estimated groceries"
                      : "Review groceries"}
                  </summary>
                  <p>
                    Uses your pantry, your extras and example prices. Whole
                    packages may cost more.
                  </p>
                  {preview.items.length ? (
                    <ul>
                      {preview.items.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>Your pantry covers this plan.</p>
                  )}
                </details>
              )}
              <small>
                Check labels for allergens and cross-contact before cooking.
              </small>
              <button className="primary" disabled={busy} onClick={save}>
                {preview.plan ? "Save my copy" : "Save to favorites"}
              </button>
            </>
          )}
        </section>
      )}
    </Sheet>
  );
}
