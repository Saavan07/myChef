import { measure, type Cooking } from "./model";
import { formatItem } from "../../shared/measures";

export type VoiceAction =
  | { kind: "answer"; text: string; spoken?: string }
  | { kind: "step"; step: number }
  | { kind: "timer"; seconds: number | null }
  | { kind: "pause" | "resume" | "extend"; seconds: number };

export function durationLabel(seconds: number) {
  const parts = [
    [Math.floor(seconds / 3600), "hour"],
    [Math.floor((seconds % 3600) / 60), "minute"],
    [seconds % 60, "second"],
  ] as const;
  return parts
    .filter(([n]) => n)
    .map(([n, unit]) => n + " " + unit + (n === 1 ? "" : "s"))
    .join(" and ");
}

const words =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function numeric(phrase: string): number {
  if (/^(?:\d{1,5}(?:\.\d{1,3})?|\.\d{1,3})$/.test(phrase))
    return Number(phrase);
  if (phrase === "a" || phrase === "an") return 1;
  if (["half", "half a", "half an"].includes(phrase)) return 0.5;
  if (phrase.endsWith(" and a half")) {
    const base = numeric(phrase.slice(0, -11));
    return Number.isInteger(base) && base > 0 ? base + 0.5 : NaN;
  }
  const small = words.indexOf(phrase);
  if (small >= 0) return small;
  const parts = phrase.split(" ");
  const place = tens.indexOf(parts[0]);
  const ones = parts.length === 2 ? words.indexOf(parts[1]) : 0;
  if (place >= 0 && parts.length < 3 && ones >= 0 && ones < 10)
    return (place + 2) * 10 + ones;
  return NaN;
}

// Parse the entire request. Never start a shorter timer from part of an
// unrecognized command, or turn a decimal like 1.5 minutes into 15 minutes.
function duration(request: string): number | null {
  let rest = request
    .replace(
      /^(?:start|set) (?:me )?(?:(?:a |the )?timer (?:for |to )?|a (?=[\d\w]+[ -]))?/,
      "",
    )
    .replace(/^timer (?:for )?/, "")
    .replace(/ timer$/, "")
    .replace(/\b(an|a) (half (?:hour|minute))\b/, "$2")
    .replace(/([a-z0-9])-([a-z])/g, "$1 $2")
    .replace(/(\d)([hms])/g, "$1 $2")
    .replace(/^([a-z0-9 ]+) (minute|hour)s? and a half$/, "$1 and a half $2s");
  let last = 86400,
    seconds = 0;
  for (let i = 0; i < 3 && rest.length; i++) {
    const match = rest.match(
      /^([\w. ]{1,34}?) (hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?: (?:and )?|$)/,
    );
    if (!match) return null;
    const n = numeric(match[1]);
    const factor = match[2][0] === "h" ? 3600 : match[2][0] === "m" ? 60 : 1;
    if (!Number.isFinite(n) || n < 0 || factor >= last) return null;
    seconds += n * factor;
    last = factor;
    rest = rest.slice(match[0].length);
  }
  return !rest && seconds >= 1 && seconds <= 86400 && Number.isInteger(seconds)
    ? seconds
    : null;
}
function ingredientLabel(s: string) {
  return s
    .replace(/\b(tomato|potato)es$/, "$1")
    .replace(
      /\b(chickpea|egg|carrot|bean|onion|avocado|breast|cucumber|pepper|tortilla|shell|seed|mushroom|banana|noodle|lentil)s$/,
      "$1",
    );
}

export function interpretCooking(
  text: string,
  data: Cooking,
  now = Date.now(),
): VoiceAction {
  const q = text
    .toLowerCase()
    .trim()
    .replace(/[?!.,]+$/g, "")
    .replace(/,\s+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^please /, "")
    .replace(/ please$/, "");
  const answer = (text: string, spoken?: string): VoiceAction => ({
    kind: "answer",
    text,
    spoken,
  });
  const { step, timer_ends_at, timer_paused_seconds: held } = data.progress;
  const remaining =
    held ||
    (timer_ends_at ? Math.max(0, Math.ceil((timer_ends_at - now) / 1000)) : 0);
  const s = data.recipe.steps[step];
  if (!s) return answer("Reopen this dinner to reload its current step.");
  if (
    /^(?:next|next step|continue|go forward|go to (?:the )?next step)$/.test(q)
  )
    return step + 1 < data.recipe.steps.length
      ? { kind: "step", step: step + 1 }
      : answer(
          "That's the last step. Review ingredients on screen before recording this meal.",
        );
  if (/^(?:back|previous|go back|previous step|last step)$/.test(q))
    return step
      ? { kind: "step", step: step - 1 }
      : answer("You're on the first step.");
  const jump = q.match(/^(?:go to|jump to|read) step (\w+)$/);
  if (jump) {
    const index = numeric(jump[1]) - 1;
    if (Number.isInteger(index) && data.recipe.steps[index])
      return q.startsWith("read ")
        ? answer(data.recipe.steps[index].instruction)
        : { kind: "step", step: index };
    return answer(
      "There are " + data.recipe.steps.length + " steps in this recipe.",
    );
  }
  if (/^(?:where am i|what step(?: am i on)?|current step)$/.test(q))
    return answer(
      "Step " +
        (step + 1) +
        " of " +
        data.recipe.steps.length +
        ". " +
        s.instruction,
    );
  if (
    /^(?:repeat|read|read it|read step|read this step|repeat step|repeat that|what do i do)$/.test(
      q,
    )
  )
    return answer(s.instruction);
  if (/^(?:what's next|what is next|read the next step)$/.test(q))
    return answer(
      data.recipe.steps[step + 1]?.instruction ?? "You're on the last step.",
    );
  if (/^(?:tip|tips|any tips|help me)$/.test(q))
    return answer(s.tip || "No extra tip for this step. " + s.instruction);
  // Only quote verified temperatures present in this version of the recipe.
  // An oven setting can never answer a food thermometer question.
  const oven =
    /^(?:oven (?:temp|temperature)|(?:what|which) (?:oven )?(?:temp|temperature)(?: (?:is|for|do i set|should i set|should) (?:the |my )?oven(?: to| be)?)|what (?:do i|should i) (?:set|preheat) (?:the |my )?oven to)$/.test(
      q,
    );
  const internal =
    /^(?:internal (?:temp|temperature)|what (?:internal )?(?:temp|temperature) (?:is safe|should (?:it|the food) (?:be|reach)|do i (?:need|check))|how (?:do i|can i) (?:know|tell) (?:when|if) (?:it|it's|it is) (?:is )?done|is it done)$/.test(
      q,
    );
  const both =
    /^(?:what (?:is |are )?(?:the )?(?:cooking )?temperatures?|temperature|temperatures|what temp|what temperature should i use)$/.test(
      q,
    );
  if (oven || internal || both) {
    const method = data.recipe.steps
      .map((step) => step.instruction + " " + (step.tip || ""))
      .join(" ");
    const preheat = method.match(/oven to (\d{3} F \(\d{2,3} C\))/i)?.[1];
    const target = method.match(
      /\b(?:145 F \(63 C\)|160 F \(71 C\)|165 F \(74 C\))/,
    )?.[0];
    const lines = [];
    if (preheat && !internal) lines.push("Set the oven to " + preheat + ".");
    if (target && !oven)
      lines.push(
        "Use a food thermometer to check for an internal temperature of " +
          target +
          ".",
      );
    return answer(
      lines.join(" ") ||
        (oven
          ? "This recipe doesn't specify an oven setting."
          : "This recipe doesn't specify that temperature. Check the written steps. I can't tell if the food is done."),
    );
  }
  if (/^pause (?:the |my )?timer$/.test(q)) {
    if (held) return answer("Your timer is already paused.");
    return remaining
      ? { kind: "pause", seconds: remaining }
      : answer("No timer is running.");
  }
  if (/^resume (?:the |my )?timer$/.test(q))
    return held
      ? { kind: "resume", seconds: held }
      : answer("There is no paused timer.");
  const extra =
    q.match(/^add (.+) to (?:the |my )?timer$/) ??
    q.match(/^extend (?:the |my )?timer by (.+)$/);
  if (extra) {
    if (!remaining) return answer("Set a timer first.");
    const by = duration(extra[1]);
    if (!by || remaining + by > 86400)
      return answer(
        "Give a clear duration that keeps the timer within 24 hours.",
      );
    return { kind: "extend", seconds: by };
  }
  if (/^(?:stop|cancel|clear) (?:the |my )?timer$/.test(q))
    return { kind: "timer", seconds: null };
  if (
    /^(?:how much time(?: is)? left|time left|timer status|check timer|how much longer)$/.test(
      q,
    )
  )
    return answer(
      held
        ? "Timer paused with " + durationLabel(held) + " left."
        : timer_ends_at
          ? remaining
            ? "Timer has " + durationLabel(remaining) + " left."
            : "Time's up. Check your food."
          : "No timer is running.",
    );
  if (/^(?:start|set)(?: a| the)? timer$/.test(q) && s.timer_minutes)
    return { kind: "timer", seconds: s.timer_minutes * 60 };
  if (/^(?:start|set|timer)\b/.test(q)) {
    const seconds = duration(q);
    if (seconds) return { kind: "timer", seconds };
    return answer(
      'I couldn\'t set that timer. Try "set a timer for 2 minutes and 30 seconds". Use one second to 24 hours.',
    );
  }
  if (
    /^(?:how many servings|how many portions|how many people|servings|how many does this serve)$/.test(
      q,
    )
  )
    return answer(
      "This batch makes " +
        data.entry.servings +
        (data.entry.servings === 1 ? " serving." : " servings."),
    );
  if (
    /^(?:read ingredients|read the ingredients|ingredients|what do i need|what are the ingredients)$/.test(
      q,
    )
  )
    return answer(
      data.usage.map((i) => measure(i) + " " + i.name).join(", ") ||
        "Use your reserved leftover portion.",
      data.usage.map((i) => formatItem(i, true)).join(", ") || undefined,
    );
  if (
    /^(?:what (?:did i|did we) (?:substitute|swap|change)|substitutions?|replacements?|what changed)$/.test(
      q,
    )
  ) {
    const change = data.recipe.substitution;
    return answer(
      change
        ? "This version uses " +
            change.to +
            " in place of " +
            change.from +
            ". Follow the updated ingredients and method."
        : "No ingredient swap is recorded for this recipe.",
    );
  }
  if (
    /^(?:nutrition|macros|how (?:much|many) (?:protein|fat|calories|carbs|fiber)(?: (?:is there|are there|in (?:this|one serving)|per serving|in this (?:dish|recipe|meal)))?)$/.test(
      q,
    )
  ) {
    const n = data.recipe.nutrition;
    if (!n || (q.includes("fiber") && n.fiber == null))
      return answer("That estimate isn't available for this recipe.");
    return answer(
      "One serving has about " +
        n.kcal +
        " calories, " +
        n.protein +
        " grams of protein, " +
        n.carbs +
        " grams of carbs and " +
        n.fat +
        " grams of fat." +
        (n.fiber != null ? " About " + n.fiber + " grams of fiber." : ""),
    );
  }
  if (/^(how much|how many|amount of) /.test(q)) {
    const query = ingredientLabel(
      q
        .replace(/^(how much|how many|amount of) /, "")
        .replace(/^(?:of )?(?:the )?/, "")
        .replace(
          /^(?:cups?|tablespoons?|teaspoons?|cloves?|ounces?|grams?) of /,
          "",
        )
        .replace(
          / (do i need|should i use|do i use|should i add|do i add|is there|for this batch)$/,
          "",
        ),
    );
    const exact = data.usage.find((x) => query === ingredientLabel(x.name));
    const matches = data.usage.filter(
      (x) =>
        query.length >= 3 &&
        (" " + ingredientLabel(x.name) + " ").includes(" " + query + " "),
    );
    const item = exact ?? (matches.length === 1 ? matches[0] : undefined);
    if (item)
      return answer(
        measure(item) + " " + item.name + " for this batch.",
        formatItem(item, true) + " for this batch.",
      );
    return answer(
      matches.length > 1
        ? "More than one ingredient matches. Ask for " +
            matches.map((i) => i.name).join(" or ") +
            "."
        : "I couldn't match that ingredient in this batch. Ask me to read ingredients.",
    );
  }
  return answer(
    "Try next step, repeat, ingredients, how much rice, or set a timer for five minutes.",
  );
}

export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onresult:
    | ((e: {
        results: {
          [n: number]: {
            isFinal: boolean;
            [n: number]: { transcript: string };
          };
        };
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};
declare global {
  interface Window {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  }
}
export function speak(text: string) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(
    text
      .replaceAll(" F (", " degrees Fahrenheit (")
      .replaceAll(" C)", " degrees Celsius)"),
  );
  utterance.lang = "en-US";
  window.speechSynthesis.speak(utterance);
}
