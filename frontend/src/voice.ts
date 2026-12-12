import { clock, measure, type Cooking } from "./model";
export type VoiceAction =
  | { kind: "answer"; text: string }
  | { kind: "step"; step: number }
  | { kind: "timer"; seconds: number | null };
const words = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];
export function interpretCooking(
  text: string,
  data: Cooking,
  now = Date.now(),
): VoiceAction {
  const q = text
    .toLowerCase()
    .trim()
    .replace(/[.,?!]/g, "")
    .replace(/\s+/g, " ");
  const answer = (text: string): VoiceAction => ({ kind: "answer", text });
  const { step, timer_ends_at } = data.progress;
  const s = data.recipe.steps[step];
  if (/^(?:next|next step|continue|go forward)$/.test(q))
    return step + 1 < data.recipe.steps.length
      ? { kind: "step", step: step + 1 }
      : answer(
          "That's the last step. Review ingredients on screen before recording this meal.",
        );
  if (/^(?:back|previous|go back|previous step|last step)$/.test(q))
    return step
      ? { kind: "step", step: step - 1 }
      : answer("You're on the first step.");
  if (
    /^(?:repeat|read|read it|read step|read this step|repeat step|what do i do|what's next)$/.test(
      q,
    )
  )
    return answer(s.instruction);
  if (/^(?:tip|any tips|help me)$/.test(q))
    return answer(s.tip || "No extra tip for this step. " + s.instruction);
  if (/^(?:stop|cancel|clear) (?:the )?timer$/.test(q))
    return { kind: "timer", seconds: null };
  if (
    /^(?:how much time(?: is)? left|time left|timer status|check timer)$/.test(
      q,
    )
  )
    return answer(
      timer_ends_at
        ? "Timer: " + clock(timer_ends_at, now)
        : "No timer is running.",
    );
  if (/^(?:start|set)(?: a| the)? timer$/.test(q) && s.timer_minutes)
    return { kind: "timer", seconds: s.timer_minutes * 60 };
  const timer = q.match(
    /^(?:set|start)(?: a| the)?(?: timer(?: for)?)? (\d{1,3}|[a-z]+)(?:-| )(minutes?|mins?|seconds?|secs?)(?: timer)?$/,
  );
  if (timer) {
    const n = Number(timer[1]) || words.indexOf(timer[1]);
    const seconds = n * (timer[2].startsWith("m") ? 60 : 1);
    if (seconds > 0 && seconds <= 86400) return { kind: "timer", seconds };
  }
  if (
    /^(?:how many servings|how many portions|how many people|servings)$/.test(q)
  )
    return answer("This batch makes " + data.entry.servings + " servings.");
  if (/^(?:read ingredients|ingredients|what do i need)$/.test(q))
    return answer(
      data.usage.map((i) => measure(i) + " " + i.name).join(", ") ||
        "Use your reserved leftover portion.",
    );
  if (/^(how much|how many|amount of) /.test(q)) {
    const query = q
      .replace(/^(how much|how many|amount of) /, "")
      .replace(/ (do i need|should i use|do i use)$/, "");
    const item = data.usage.find(
      (x) => query === x.name || query === x.name + "s",
    );
    if (item)
      return answer(measure(item) + " " + item.name + " for this batch.");
    return answer(
      "I couldn't match that ingredient in this batch. Ask me to read ingredients.",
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
        results: { [n: number]: { [n: number]: { transcript: string } } };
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
