export type Ingredient = {
  name: string;
  quantity: number;
  unit: string;
  allergens?: string[];
};
export type PantryItem = Omit<Ingredient, "quantity"> & {
  id: string;
  quantity: number | null;
  use_first?: boolean;
};
export type Step = {
  instruction: string;
  tip?: string;
  timer_minutes: number | null;
};
export type Recipe = {
  id: string;
  name: string;
  meal_type: string;
  image: string;
  cuisine: string;
  ingredients: Ingredient[];
  steps: Step[];
  dietary_tags: string[];
  base_servings: number;
  prep_time_minutes: number;
  experience?: {
    minutes: number | null;
    portions: string | null;
    samples: number;
    note: string;
  } | null;
  matches_diet?: boolean;
  fits_plan?: boolean;
  eligible: boolean;
  pantry_percent: number;
  cost_cents: number | null;
  missing_cents: number | null;
  nutrition: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number | null;
  } | null;
  covered: string[];
  priority?: string[];
  missing: string[];
  custom?: boolean;
  shared_only?: boolean;
  components?: Record<string, string>;
  substitution?: { from: string; to: string; original: string };
};
export type Entry = {
  id: string;
  date: string;
  kind: "cook" | "leftover";
  recipe_id: string;
  source_entry_id: string | null;
  servings: number;
  locked: boolean;
};
export type Progress = {
  step: number;
  completed: boolean;
  timer_ends_at: number | null;
  timer_paused_seconds?: number | null;
  revision?: number;
};
export type Feedback = {
  actual_minutes: number | null;
  portions: string | null;
  notes: string;
};
export type Completion = {
  entry_id: string;
  recipe_id: string;
  recipe_name: string;
  kind: string;
  servings: number;
  recorded_at: string;
  feedback: Feedback;
  deducted: Ingredient[];
  untracked: Ingredient[];
  used_ingredients: Ingredient[];
};
export type Journal = Completion & {
  plan_id: string | null;
  photo: string | null;
  date: string;
};
export type Plan = {
  id: string;
  start_date: string;
  entries: Entry[];
  version: number;
  servings: number;
  max_minutes: number;
  recipe_ids: string[];
  completions?: Record<string, Completion>;
  leftover_warnings?: Record<string, string>;
  progress: Record<string, Progress>;
  checked: string[];
  purchases?: Receipt[];
  overview?: {
    batches: number;
    reheats: number;
    cooking_minutes: number | null;
    average: Recipe["nutrition"];
  };
  filters?: { dietary_preferences: string[]; dietary_restrictions: string[] };
  budget_cents?: number | null;
  store?: string | null;
  goal?: string;
  cuisines?: string[];
};
export type ListItem = Ingredient & {
  key: string;
  checked: boolean;
  manual: boolean;
  id?: string;
  display: string;
  sources: string[];
  cents: number | null;
  source: string;
  unavailable: boolean;
  aisle: string;
  packages?: number;
  pack_cents?: number;
};
export type Quote = {
  store: string | null;
  cents: number;
  examples: number;
  recorded: number;
  unavailable: number;
  unpriced: number;
  package_total: number | null;
};
export type Receipt = {
  id: string;
  recorded_at: string;
  total_cents?: number | null;
  items: Ingredient[];
};
export type List = {
  spending?: {
    spent_cents: number;
    projected_cents: number;
    remaining_cents: number | null;
    missing_totals: number;
    partial: boolean;
  };
  shopping_list_items: ListItem[];
  already_have_items: ListItem[];
  estimate: Quote | null;
  comparisons: Quote[];
  warnings: string[];
};
export type Observation = Ingredient & {
  id: string;
  store: string;
  cents: number | null;
  stock: string;
  recorded_at: string;
};
export type Cooking = {
  entry: Entry;
  recipe: Recipe;
  version: number;
  progress: Progress;
  usage: (Ingredient & { key: string; available: number })[];
  pantry_revision: string;
  source_finished: boolean;
  completion: Completion | null;
};
export type Person = {
  username: string;
  sent: boolean;
  state: "pending" | "friends" | "blocked";
};
export type Shared = {
  id: string;
  kind: "recipe" | "photo" | "shopping" | "plan";
  sender: string;
  recipient: string;
  created_at: string;
  sent: boolean;
  body: {
    message: string;
    recipe_id?: string;
    photo?: string;
    plan?: {
      recipe_ids: string[];
      days: number;
      servings: number;
      max_minutes: number;
      leftovers: boolean;
      pattern?: string;
    };
    start_date?: string;
  };
  replies: { id: string; username: string; body: string }[];
};
export type Kitchen = {
  user_id: string;
  username: string;
  guest: boolean;
  pantry_revision: string;
  pantry: PantryItem[];
  favorites: string[];
  dietary_preferences: string[];
  dietary_restrictions: string[];
  manual: (Ingredient & { id: string })[];
  recipes: Recipe[];
  plan: Plan | null;
  plans: {
    id: string;
    count: number;
    servings: number;
    start_date: string;
    completed: number;
  }[];
  legacy: { id: string; count: number }[];
  variants: Recipe[];
  list: List | null;
  recommendations: { id: string; reasons: string[] }[];
  history: Journal[];
  prices: Observation[];
  circle: { people: Person[]; items: Shared[] };
  assistant: boolean;
  stores: boolean;
  usage: {
    model: string;
    requests: number;
    measured: number;
    input_tokens: number;
    output_tokens: number;
  }[];
};
export type Catalog = {
  recipes: Recipe[];
  cuisines: string[];
  units: string[];
  options: Record<
    string,
    { id: string; name: string; ingredients: string[] }[]
  >;
};
export type Session = { user_id: string; username: string; guest?: boolean };
export type Settings = { diets: string[]; exclusions: string[] };
export type Tab =
  | "Today"
  | "Planner"
  | "Recipes"
  | "Shopping"
  | "Pantry"
  | "Journal"
  | "Friends";
export type WeekPreview = {
  dates: Pick<Entry, "date" | "kind" | "recipe_id">[];
  max_minutes: number;
  budget_cents: number | null;
  store: string | null;
  quote: {
    total_cents: number | null;
    count: number;
    items: string[];
    unpriced: number;
  };
};
export type ShoppingChange = {
  message: string;
  added: string[];
  removed: string[];
  changed: string[];
};
export type Suggestion = {
  draft?: WeekPreview;
  proposal_id?: string;
  request?: {
    message: string;
    plan_id?: string;
    local_date: string;
    operation_id: string;
  };
  message: string;
  action: string;
  entry_id?: string;
  version?: number;
  recipes: {
    id: string;
    reasons: string[];
    missing_cents: number | null;
    changes?: ShoppingChange;
    dish?: Recipe;
    servings: number;
  }[];
};
export type Modal =
  | {
      kind:
        | "login"
        | "register"
        | "recover"
        | "claim"
        | "account"
        | "settings"
        | "more"
        | "price"
        | "stores"
        | "manage"
        | "privacy"
        | "buy"
        | "confirmGuest";
    }
  | { kind: "helper"; savings?: boolean; preview?: Suggestion }
  | { kind: "recipe"; recipe: Recipe }
  | {
      kind: "planner";
      recipe?: Recipe;
      again?: Journal;
      draft?: {
        start: string;
        days: number;
        servings: number;
        max: number;
        left: boolean;
        nights?: number[];
        goal: string;
        cuisines: string[];
        budget: string;
        store: string;
      };
    }
  | { kind: "cook"; entry: Entry }
  | { kind: "studio"; components?: Record<string, string> }
  | { kind: "swap"; entry: Entry }
  | { kind: "schedule"; recipe: Recipe; again?: Journal }
  | {
      kind: "share";
      type: Shared["kind"];
      recipe?: Recipe;
      event?: Journal;
      plan?: Plan;
    }
  | { kind: "portable"; code?: string }
  | { kind: "shareCode"; code: string; title: string }
  | { kind: "shared"; share: Shared }
  | { kind: "record"; event: Journal }
  | { kind: "stockList" }
  | { kind: "pantry"; item?: PantryItem }
  | { kind: "extra" };
export const goals: Record<string, string> = {
  balanced: "A little of everything",
  quick: "Less time cooking",
  budget: "Lower grocery cost",
  pantry: "Use my pantry",
  protein: "More protein",
};
export const title = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
export function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function day(
  value: string,
  format: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  return new Date(value + "T12:00:00").toLocaleDateString("en-US", format);
}
export const money = (cents?: number | null) =>
  cents == null ? "No price" : "$" + (cents / 100).toFixed(2);
export const amount = (n: number) => Number(n.toFixed(3)).toString();
export const unit = (s: string) => (s === "count" ? "" : s);
export function kitchenNumber(value: number, measureUnit: string) {
  if (["cup", "tbsp", "tsp", "count"].includes(measureUnit)) {
    const whole = Math.floor(value);
    for (const denominator of [2, 3, 4, 8]) {
      const numerator = Math.round((value - whole) * denominator);
      if (
        numerator > 0 &&
        numerator < denominator &&
        Math.abs(value - whole - numerator / denominator) < 0.000001
      )
        return (whole ? whole + " " : "") + numerator + "/" + denominator;
    }
  }
  return value > 0 && value < 0.001
    ? Number(value.toFixed(6)).toString()
    : amount(value);
}
export function measure(i: Ingredient, multiplier = 1) {
  const value = i.quantity * multiplier;
  const plural = value > 1 && ["cup", "slice", "clove", "can"].includes(i.unit);
  return [kitchenNumber(value, i.unit), unit(i.unit) + (plural ? "s" : "")]
    .filter(Boolean)
    .join(" ");
}
export function clock(end: number, now = Date.now()) {
  const sec = Math.max(0, Math.ceil((end - now) / 1000));
  return sec
    ? Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")
    : "Time's up";
}
export function readable(e: unknown) {
  return e instanceof Error
    ? e.message
    : "Something went wrong. Please try again.";
}
export function photoPath(id: string, event: Journal) {
  return (
    "/users/" + id + "/history/" + event.entry_id + "/photo?rev=" + event.photo
  );
}
