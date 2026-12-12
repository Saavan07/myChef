import { demo, food } from "./api";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Timer,
  Mic,
  Volume2,
  VolumeX,
  RotateCcw,
  NotebookPen,
  Camera,
  Send,
} from "lucide-react";
import { api, ApiError } from "./api";
import { useSigned, Sheet, Loading, Submit } from "./context";
import {
  title,
  measure,
  readable,
  clock,
  type Entry,
  type Feedback,
  type Cooking,
  type Progress,
  type Journal,
} from "./model";
import {
  speak,
  interpretCooking,
  durationLabel,
  type Recognition,
} from "./voice";
export function Notes({
  data,
  change,
}: {
  data: Feedback;
  change: (v: Feedback) => void;
}) {
  return (
    <div className="stack">
      <div className="two">
        <label>
          Actual minutes
          <input
            type="number"
            min="1"
            max="1440"
            step="1"
            inputMode="numeric"
            value={data.actual_minutes ?? ""}
            placeholder="Optional"
            onChange={(e) =>
              change({
                ...data,
                actual_minutes: e.target.value ? +e.target.value : null,
              })
            }
          />
        </label>
        <label>
          Portions
          <select
            value={data.portions ?? ""}
            onChange={(e) =>
              change({ ...data, portions: e.target.value || null })
            }
          >
            <option value="">No feedback</option>
            <option value="too_small">Too small</option>
            <option value="about_right">Just right</option>
            <option value="too_large">Too large</option>
          </select>
        </label>
      </div>
      <label>
        Private notes
        <textarea
          rows={3}
          placeholder="What would you change next time?"
          maxLength={1000}
          value={data.notes}
          onChange={(e) => change({ ...data, notes: e.target.value })}
        />
      </label>
    </div>
  );
}
export function Cook({ entry }: { entry: Entry }) {
  const {
    kitchen: k,
    planPath,
    refresh,
    run,
    problem,
    notify,
    close,
    replace,
    busy,
  } = useSigned();
  const path = planPath + "/cooking/" + entry.id;
  const [data, update] = useState<Cooking | null>(null),
    [error, fail] = useState(""),
    [review, show] = useState(false);
  const [minutes, change] = useState("5"),
    [now, tick] = useState(Date.now()),
    [pending, wait] = useState(false);
  const [qty, amounts] = useState<string[]>([]),
    [notes, edit] = useState<Feedback>({
      notes: "",
      portions: null,
      actual_minutes: null,
    });
  const [audio, read] = useState(false),
    [listening, listen] = useState(false),
    [answer, answerWith] = useState(""),
    [text, input] = useState(""),
    [undo, confirmUndo] = useState(false);
  const recognition = useRef<Recognition | null>(null),
    live = useRef(true),
    lock = useRef(false),
    alarmed = useRef<number | null>(null);
  const voice = demo
    ? undefined
    : window.SpeechRecognition || window.webkitSpeechRecognition;
  const last = k.history.find(
    (h) =>
      h.recipe_id === entry.recipe_id &&
      h.kind === entry.kind &&
      h.entry_id !== entry.id &&
      h.feedback.notes,
  );
  const experience =
    entry.kind === "cook" &&
    k.recipes.find((r) => r.id === entry.recipe_id)?.experience;
  const speech = !demo && !!window.speechSynthesis;
  function stopListening() {
    const rec = recognition.current;
    recognition.current = null;
    if (rec) {
      if (live.current) listen(false);
      rec.abort();
    }
  }
  function load() {
    fail("");
    void api<Cooking>(path)
      .then((next) => {
        if (!live.current) return;
        update(next);
        show(false);
        amounts(next.usage.map((i) => String(i.quantity)));
        change(
          String(next.recipe.steps[next.progress.step].timer_minutes || 5),
        );
        if (next.completion) edit(next.completion.feedback);
      })
      .catch((e) => {
        if (live.current) fail(readable(e));
      });
  }
  useEffect(() => {
    live.current = true;
    load();
    const timer = setInterval(() => tick(Date.now()), 500);
    const hidden = () => {
      if (document.hidden) {
        stopListening();
        window.speechSynthesis?.cancel();
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      live.current = false;
      stopListening();
      window.speechSynthesis?.cancel();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [path]);
  const end = data?.progress.timer_ends_at,
    held = data?.progress.timer_paused_seconds;
  useEffect(() => {
    if (end && now >= end && alarmed.current !== end) {
      alarmed.current = end;
      answerWith("Time's up. Check your food.");
      if (audio && !document.hidden) {
        stopListening();
        speak("Time's up. Check your food.");
      }
    }
  }, [now, end, audio]);
  useEffect(() => {
    let token: WakeLockSentinel | undefined,
      cancel = false;
    async function keepAwake() {
      if (!document.hidden && navigator.wakeLock)
        try {
          const next = await navigator.wakeLock.request("screen");
          if (cancel) void next.release();
          else token = next;
        } catch {
          /* Browser may decline on battery saver. */
        }
    }
    void keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      cancel = true;
      void token?.release();
      document.removeEventListener("visibilitychange", keepAwake);
    };
  }, []);
  if (error)
    return (
      <Sheet title="Cooking">
        <p className="warning">{error}</p>
        <button className="secondary" onClick={load}>
          Reload cooking
        </button>
      </Sheet>
    );
  if (!data)
    return (
      <Sheet title="Cooking">
        <Loading text="Loading your recipe" />
      </Sheet>
    );
  const c = data,
    r = c.recipe,
    n = c.progress.step,
    step = r.steps[n],
    lastStep = n === r.steps.length - 1,
    done = c.completion;
  const paused = pending || busy;
  async function progress(changes: Partial<Progress>, forceSpeak = false) {
    if (lock.current || busy) return;
    stopListening();
    lock.current = true;
    wait(true);
    answerWith("");
    try {
      const result = await api<Cooking>(path, "PATCH", {
        ...c.progress,
        ...changes,
        version: c.version,
      });
      if (!live.current) return;
      update(result);
      if (changes.step !== undefined) {
        const next = result.recipe.steps[result.progress.step];
        change(String(next.timer_minutes || 5));
        if (audio || forceSpeak) speak(next.instruction);
      }
      if (changes.timer_ends_at !== undefined) {
        const seconds =
          changes.timer_paused_seconds ||
          (changes.timer_ends_at
            ? Math.max(
                0,
                Math.ceil((changes.timer_ends_at - Date.now()) / 1000),
              )
            : 0);
        const line = changes.timer_paused_seconds
          ? "Timer paused with " + durationLabel(seconds) + " left."
          : !changes.timer_ends_at
            ? "Timer cleared."
            : seconds
              ? "Timer set for " + durationLabel(seconds) + "."
              : "Time's up. Check your food.";
        answerWith(line);
        if ((audio || forceSpeak) && !document.hidden) speak(line);
      }
      await refresh();
    } catch (e) {
      if (live.current) {
        problem(readable(e));
        if (e instanceof ApiError && e.status === 409) load();
      }
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function timer(seconds: number | null, spoken = false) {
    if (
      seconds !== null &&
      (!Number.isFinite(seconds) || seconds < 1 || seconds > 86400)
    ) {
      problem("Use a timer between one second and 24 hours.");
      return;
    }
    if (
      seconds &&
      (held || (end && end > Date.now())) &&
      !confirm("Replace the current timer?")
    )
      return;
    void progress(
      {
        timer_ends_at: seconds ? Date.now() + Math.round(seconds * 1000) : null,
        timer_paused_seconds: null,
      },
      spoken,
    );
  }
  function handle(q: string, spoken = false) {
    if (!live.current || lock.current || review || busy || document.hidden)
      return;
    stopListening();
    const action = interpretCooking(q, c);
    if (action.kind === "answer") {
      answerWith(action.text);
      if (audio || spoken) speak(action.spoken ?? action.text);
    } else if (action.kind === "timer") timer(action.seconds, spoken);
    else if (action.kind === "step")
      void progress({ step: action.step }, spoken);
    else if (action.kind === "pause" || (action.kind === "extend" && held)) {
      void progress(
        {
          timer_ends_at: null,
          timer_paused_seconds:
            action.kind === "pause"
              ? action.seconds
              : (held || 0) + action.seconds,
        },
        spoken,
      );
    } else {
      void progress(
        {
          timer_ends_at:
            (action.kind === "extend" && end ? end : Date.now()) +
            action.seconds * 1000,
          timer_paused_seconds: null,
        },
        spoken,
      );
    }
  }
  function hear() {
    if (!voice) return;
    if (listening) {
      stopListening();
      listen(false);
      return;
    }
    try {
      window.speechSynthesis?.cancel();
      const rec = new voice();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.continuous = false;
      rec.onend = () => {
        if (recognition.current !== rec) return;
        recognition.current = null;
        listen(false);
      };
      rec.onerror = (e) => {
        if (recognition.current !== rec) return;
        recognition.current = null;
        listen(false);
        if (e.error !== "aborted")
          answerWith(
            "I couldn't hear that. Check microphone access or use the text box.",
          );
      };
      rec.onresult = (e) => {
        if (
          !live.current ||
          recognition.current !== rec ||
          !e.results[0]?.isFinal
        )
          return;
        const transcript = e.results[0][0]?.transcript?.trim();
        recognition.current = null;
        listen(false);
        if (transcript) handle(transcript, true);
      };
      recognition.current = rec;
      rec.start();
      listen(true);
    } catch {
      recognition.current = null;
      listen(false);
      answerWith("Voice input is unavailable. Type a request below.");
    }
  }
  function finish() {
    void run(
      async () => {
        const payload = {
          version: c.version,
          pantry_revision: c.pantry_revision,
          feedback: notes,
          used_ingredients: c.usage.map((i, n) => ({
            key: i.key,
            quantity: +qty[n],
          })),
        };
        try {
          await api<{ completion: Journal }>(path + "/finish", "POST", payload);
          const [next] = await Promise.all([api<Cooking>(path), refresh()]);
          return next;
        } catch (e) {
          if (e instanceof ApiError && e.status === 409) load();
          throw e;
        }
      },
      (next) => {
        update(next);
        show(false);
        if (next.completion) edit(next.completion.feedback);
        notify("Saved in your cooking journal.");
      },
    );
  }
  const record = k.history.find((h) => h.entry_id === entry.id);
  return (
    <Sheet
      title={r.name}
      wide
      eyebrow={
        done ? "Dinner recorded" : review ? "Finish cooking" : "Cooking mode"
      }
    >
      {done ? (
        <div className="stack">
          <div className="success">
            <Check />
            <div>
              <h3>Saved to your journal</h3>
              <p>The shopping list now covers your remaining dinners.</p>
            </div>
          </div>
          {done.deducted.length > 0 && (
            <p>
              Used from pantry:{" "}
              {done.deducted.map((i) => measure(i) + " " + i.name).join(", ")}.
            </p>
          )}
          {done.untracked.length > 0 && (
            <small>
              Untracked amounts:{" "}
              {done.untracked.map((i) => measure(i) + " " + i.name).join(", ")}.
              Pantry stock never goes below zero.
            </small>
          )}
          <Notes data={notes} change={edit} />
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                void run(
                  async () => {
                    await api(path + "/feedback", "PATCH", {
                      version: c.version,
                      feedback: notes,
                    });
                    await refresh();
                  },
                  () => {
                    load();
                    notify("Notes saved.");
                  },
                )
              }
            >
              <NotebookPen />
              Save notes
            </button>
            {record && (
              <button
                className="secondary"
                onClick={() => replace({ kind: "record", event: record })}
              >
                <Camera />
                Photo & journal
              </button>
            )}
            <button className="secondary" onClick={close}>
              Done
            </button>
          </div>
          {undo ? (
            <div className="inset stack">
              <p>
                This restores only the stock deducted and removes the journal
                record, photo and its shares. Undo any served leftovers first.
              </p>
              <div className="actions">
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      async () => {
                        await api(path + "/finish", "DELETE", {
                          version: c.version,
                          pantry_revision: c.pantry_revision,
                        });
                        await refresh();
                      },
                      () => {
                        close();
                        notify("Dinner undone.");
                      },
                    )
                  }
                >
                  Confirm undo
                </button>
                <button
                  className="secondary"
                  onClick={() => confirmUndo(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button className="link" onClick={() => confirmUndo(true)}>
              <RotateCcw />
              Undo dinner
            </button>
          )}
        </div>
      ) : review ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            finish();
          }}
        >
          <h3>Review actual amounts</h3>
          <p>
            {entry.kind === "leftover"
              ? "This was already counted when the original batch was made."
              : "Only tracked stock will be deducted. Change any amounts you used differently."}
          </p>
          {c.usage.map((i, index) => (
            <div className="amount-row" key={i.key}>
              <div>
                <b>{title(i.name)}</b>
                <small>
                  On hand {measure({ ...i, quantity: i.available })}
                </small>
              </div>
              <label>
                {i.unit}
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  min="0"
                  max="100000"
                  required
                  aria-label={"Used " + i.name}
                  value={qty[index]}
                  onChange={(e) =>
                    amounts(
                      qty.map((v, j) => (index === j ? e.target.value : v)),
                    )
                  }
                />
              </label>
            </div>
          ))}
          <Notes data={notes} change={edit} />
          <div className="actions">
            <button
              className="secondary"
              type="button"
              onClick={() => show(false)}
            >
              Back to steps
            </button>
            <Submit>
              <Check />
              Record dinner
            </Submit>
          </div>
        </form>
      ) : (
        <>
          <div className="cook-summary">
            <img className="thumb" src={food(r.image)} alt="" />
            <div>
              <b>
                {entry.servings} {entry.servings === 1 ? "serving" : "servings"}
              </b>
              <small>
                {entry.kind === "leftover"
                  ? "Reserved portion"
                  : r.prep_time_minutes + " minutes, estimated"}
              </small>
            </div>
            {speech && (
              <button
                className="secondary"
                aria-pressed={audio}
                onClick={() => {
                  stopListening();
                  read(!audio);
                  audio
                    ? window.speechSynthesis.cancel()
                    : speak(step.instruction);
                }}
              >
                {audio ? <VolumeX /> : <Volume2 />}
                {audio ? "Mute" : "Read aloud"}
              </button>
            )}
          </div>
          {experience && <p className="inset">{experience.note}</p>}
          {last && (
            <p className="inset">
              Last time you wrote, “{last.feedback.notes}”
            </p>
          )}
          {!c.source_finished && (
            <p className="warning">
              Record the original cooking day before serving this batch.
            </p>
          )}
          {entry.servings > k.plan!.servings && (
            <p className="inset">
              Reserve {entry.servings - k.plan!.servings} servings in shallow
              containers. Refrigerate within 2 hours, or 1 hour above 90 F. Use
              within 4 days.
            </p>
          )}
          {c.usage.length > 0 && (
            <details className="inset">
              <summary>Ingredients for this batch ({c.usage.length})</summary>
              {entry.servings > c.recipe.base_servings && (
                <p>
                  These amounts include all {entry.servings} servings. Use a
                  larger pan or cook in batches if crowded. Allow extra time.
                </p>
              )}
              <div className="ingredient-grid">
                {c.usage.map((i) => (
                  <div key={i.key}>
                    <span>{title(i.name)}</span>
                    <b>{measure(i)}</b>
                  </div>
                ))}
              </div>
            </details>
          )}
          <div className="step-box">
            <div className="between">
              <p className="eyebrow">
                Step {n + 1} of {r.steps.length}
              </p>
              {speech && (
                <button
                  className="icon"
                  aria-label="Repeat step"
                  onClick={() => speak(step.instruction)}
                >
                  <Volume2 />
                </button>
              )}
            </div>
            <progress
              aria-label="Step progress"
              max={r.steps.length}
              value={n + 1}
            />
            <h3>{step.instruction}</h3>
            {step.tip && <p>{step.tip}</p>}
            <div className="between">
              <button
                className="secondary"
                disabled={n === 0 || paused}
                onClick={() => void progress({ step: n - 1 })}
              >
                <ArrowLeft />
                Back
              </button>
              {lastStep ? (
                <button
                  className="primary"
                  disabled={paused || !c.source_finished}
                  onClick={() => {
                    stopListening();
                    window.speechSynthesis?.cancel();
                    show(true);
                  }}
                >
                  Finish cooking
                  <Check />
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={paused}
                  onClick={() => void progress({ step: n + 1 })}
                >
                  Next step
                  <ArrowRight />
                </button>
              )}
            </div>
          </div>
          <div className="inset stack">
            <div className="between">
              <div className="inline">
                <Timer />
                <b>
                  {held
                    ? "Paused " + clock(held * 1000, 0)
                    : end
                      ? clock(end, now)
                      : "Step timer"}
                </b>
              </div>
              {end || held ? (
                <div className="actions">
                  {held || (end && end > now) ? (
                    <>
                      <button
                        className="secondary"
                        disabled={paused}
                        onClick={() =>
                          handle(held ? "resume timer" : "pause timer")
                        }
                      >
                        {held ? "Resume timer" : "Pause timer"}
                      </button>
                      <button
                        className="secondary"
                        disabled={paused}
                        onClick={() => handle("add one minute to the timer")}
                      >
                        +1 min
                      </button>
                    </>
                  ) : null}
                  <button
                    className="secondary"
                    disabled={paused}
                    onClick={() => timer(null)}
                  >
                    Clear timer
                  </button>
                </div>
              ) : (
                <div className="inline">
                  <input
                    className="timer-input"
                    type="number"
                    aria-label="Timer minutes"
                    min=".1"
                    max="1440"
                    step=".1"
                    value={minutes}
                    onChange={(e) => change(e.target.value)}
                  />
                  <span>min</span>
                  <button
                    className="secondary"
                    disabled={paused}
                    onClick={() => timer(+minutes * 60)}
                  >
                    Start
                  </button>
                </div>
              )}
            </div>
            <small>
              Keep this screen open for alerts. Reopening the recipe restores
              the timer.
            </small>
          </div>
          <div className="stack">
            <div className="between">
              <h3>Cooking companion</h3>
              {voice && (
                <button
                  className="secondary"
                  aria-pressed={listening}
                  disabled={paused}
                  onClick={hear}
                >
                  <Mic />
                  {listening ? "Listening..." : "Speak"}
                </button>
              )}
            </div>
            <small>
              {voice
                ? "Tap Speak for one command. Your browser may process audio online. "
                : "Voice input is unavailable here. "}
              Try “repeat”, “how much rice”, “what temperature”, “next step”,
              “start a 5 minute timer” or “add one minute to the timer”.
            </small>
            <form
              className="inline"
              onSubmit={(e) => {
                e.preventDefault();
                handle(text);
                input("");
              }}
            >
              <input
                value={text}
                aria-label="Cooking command"
                placeholder="Ask about this step..."
                onChange={(e) => input(e.target.value)}
              />
              <button
                className="icon"
                type="submit"
                aria-label="Ask cooking companion"
                disabled={!text.trim() || paused}
              >
                <Send />
              </button>
            </form>
            {answer && (
              <p className="inset" role="status">
                {answer}
              </p>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}
