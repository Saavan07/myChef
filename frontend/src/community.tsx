import { demo, food } from "./api";
import { DinnerCard } from "./meal-card";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronRight,
  Heart,
  ImagePlus,
  MessageCircle,
  NotebookPen,
  RefreshCw,
  Search,
  Share2,
  ShoppingBasket,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api, base } from "./api";
import { useSigned, Sheet, Empty, Submit, useFetch, Loading } from "./context";
import {
  today,
  day,
  title,
  measure,
  photoPath,
  type Journal,
  type Modal,
  type Shared,
  type ListItem,
  type Recipe,
} from "./model";
import { Notes } from "./cook";
import { codeForWeek, ReceiveCode } from "./cards";
const date = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const portions: Record<string, string> = {
  too_small: "Too small",
  about_right: "Just right",
  too_large: "Too large",
};
function thumbnail(userId: string, e: Journal, r?: Recipe) {
  return e.photo ? base + photoPath(userId, e) : food(r?.image || "bowl");
}
export function JournalPage() {
  const { kitchen: k, open, recipe, go } = useSigned();
  const [query, search] = useState(""),
    [filter, change] = useState("All meals");
  const events = k.history.filter(
    (h) =>
      (filter === "All meals" ||
        (filter === "Cooked" && h.kind === "cook") ||
        (filter === "With photos" && h.photo) ||
        (filter === "Leftovers" && h.kind === "leftover")) &&
      [h.recipe_name, h.feedback.notes].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  const minutes = k.history
    .filter((h) => h.kind === "cook" && h.feedback.actual_minutes)
    .map((h) => h.feedback.actual_minutes!);
  const avg = minutes.length
    ? Math.round(minutes.reduce((s, n) => s + n, 0) / minutes.length)
    : null;
  return (
    <div className="page-stack">
      {k.history.length > 0 && (
        <>
          <div className="toolbar">
            <label className="search-box">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Search meals and notes"
                aria-label="Search meals and notes"
              />
            </label>
            <select
              aria-label="Filter cooking journal"
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              {["All meals", "Cooked", "With photos", "Leftovers"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <p>
            {k.history.filter((e) => e.kind === "cook").length} cooking sessions
            / {k.history.filter((e) => e.kind === "leftover").length} leftover
            meals
            {avg !== null
              ? " / " +
                avg +
                " min on average across " +
                minutes.length +
                " timed sessions"
              : ""}
          </p>
        </>
      )}
      {events.length ? (
        <div className="gallery journal-grid">
          {events.map((e) => {
            const r = recipe(e.recipe_id);
            return (
              <article className="food-card" key={e.entry_id}>
                <button
                  className="card-cover"
                  onClick={() => open({ kind: "record", event: e })}
                >
                  <img
                    src={thumbnail(k.user_id, e, r)}
                    alt={e.photo ? "Your photo of " + e.recipe_name : ""}
                  />
                  <span className="time-tag">
                    {e.photo ? <Camera /> : <BookOpen />}
                    {e.photo ? "Your photo" : "Recipe image"}
                  </span>
                  <span className="sr">View {e.recipe_name}</span>
                </button>
                <div className="food-body">
                  <small>
                    {date(e.recorded_at)} /{" "}
                    {e.kind === "cook" ? "Cooked" : "Leftovers"}
                  </small>
                  <button
                    className="card-name"
                    onClick={() => open({ kind: "record", event: e })}
                  >
                    {e.recipe_name}
                  </button>
                  {e.feedback.notes && (
                    <p className="clamp">{e.feedback.notes}</p>
                  )}
                  <div className="between">
                    <button
                      className="link"
                      disabled={!r}
                      onClick={() =>
                        r && open({ kind: "schedule", recipe: r, again: e })
                      }
                    >
                      <RefreshCw />
                      Cook again
                    </button>
                    <button
                      className="icon"
                      onClick={() => open({ kind: "record", event: e })}
                      aria-label="Open journal record"
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty
          icon={<NotebookPen />}
          heading={
            k.history.length
              ? "No matching meals"
              : "Your first dinner goes here"
          }
          action={
            <button className="primary" onClick={() => go("Planner")}>
              Open planner
              <ArrowRight />
            </button>
          }
        >
          Only meals you record as finished appear here. Add a photo, remember a
          change or put a favorite back on the menu.
        </Empty>
      )}
    </div>
  );
}
export function RecordSheet({ event }: { event: Journal }) {
  const {
    kitchen: k,
    recipe,
    open,
    run,
    notify,
    save,
    refresh,
    path,
    busy,
    close,
    go,
  } = useSigned();
  const e = k.history.find((x) => x.entry_id === event.entry_id) ?? event,
    r = recipe(e.recipe_id);
  const url = path + "/history/" + e.entry_id;
  const [feedback, change] = useState(e.feedback),
    [deleting, remove] = useState(false);
  const [fileKey, reset] = useState(0);
  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024)
      throw Error("Choose a photo smaller than 5 MB.");
    if (!["image/jpeg", "image/webp", "image/png"].includes(file.type))
      throw Error("Use a JPEG, PNG or WebP photo.");
    await api(url + "/photo", "PUT", file);
    await refresh();
  }
  return (
    <Sheet
      title={e.recipe_name}
      eyebrow={
        date(e.recorded_at) +
        " / " +
        (e.kind === "cook" ? "Cooked" : "Leftovers")
      }
    >
      <img
        className="journal-photo"
        src={thumbnail(k.user_id, e, r)}
        alt={e.photo ? "Your dinner" : "Recipe illustration"}
      />
      {demo ? (
        <small>
          Recipe illustration. Photo uploads are available in the full app.
        </small>
      ) : (
        <>
          <small>
            {e.photo
              ? "Your photo. Replacing it removes the image from earlier shares."
              : "Recipe illustration. Upload your own photo to remember this meal."}
          </small>
          <div className="actions">
            <label className="secondary file-button">
              <ImagePlus />
              {e.photo ? "Replace" : "Add photo"}
              <input
                key={fileKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(ev) => {
                  const file = ev.target.files?.[0];
                  if (file)
                    void run(
                      () => upload(file),
                      () => notify("Saved your private photo."),
                    );
                  reset(fileKey + 1);
                }}
              />
            </label>
            {e.photo && (
              <>
                <a
                  className="secondary"
                  href={base + photoPath(k.user_id, e)}
                  download="dinner.jpg"
                >
                  Download
                </a>
                <button
                  className="icon"
                  aria-label="Delete photo"
                  onClick={() => {
                    if (
                      confirm(
                        "Remove the photo from your journal and earlier shares?",
                      )
                    )
                      save(
                        url + "/photo",
                        "DELETE",
                        undefined,
                        "Photo removed.",
                      );
                  }}
                >
                  <Trash2 />
                </button>
              </>
            )}
            {!k.guest && (
              <button
                className="secondary"
                onClick={() => open({ kind: "share", type: "photo", event: e })}
              >
                <Share2 />
                Share meal
              </button>
            )}
          </div>
        </>
      )}
      {r && (
        <DinnerCard
          key={e.entry_id}
          recipe={r}
          photo={e.photo ? thumbnail(k.user_id, e, r) : undefined}
        />
      )}
      <div className="inset stack">
        <div className="between">
          <b>
            {e.servings} {e.servings === 1 ? "serving" : "servings"}
          </b>
          <small>Planned for {day(e.date)}</small>
        </div>
        {e.plan_id ? (
          <>
            <Notes data={feedback} change={change} />
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void run(
                  async () => {
                    const p =
                      k.plan?.id === e.plan_id
                        ? k.plan
                        : (
                            await api<import("./model").Kitchen>(
                              path + "/kitchen?plan=" + e.plan_id,
                            )
                          ).plan;
                    if (!p || p.id !== e.plan_id)
                      throw Error(
                        "This plan has been archived. Reopen your journal.",
                      );
                    await api(
                      path +
                        "/meal-plans/" +
                        e.plan_id +
                        "/cooking/" +
                        e.entry_id +
                        "/feedback",
                      "PATCH",
                      { version: p.version, feedback },
                    );
                    await refresh();
                  },
                  () => notify("Cooking notes saved."),
                )
              }
            >
              Save notes
            </button>
          </>
        ) : (
          <>
            <p>{e.feedback.notes || "No notes recorded."}</p>
            <small>
              {[
                e.feedback.actual_minutes
                  ? e.feedback.actual_minutes + " min"
                  : "",
                portions[e.feedback.portions || ""],
              ]
                .filter(Boolean)
                .join(" / ") || "Archived meal"}
            </small>
          </>
        )}
      </div>
      {e.used_ingredients.length > 0 && (
        <details className="inset">
          <summary>What you used</summary>
          {e.used_ingredients.map((i) => (
            <div className="simple-row between" key={i.name}>
              <b>{title(i.name)}</b>
              <span>{measure(i)}</span>
            </div>
          ))}
        </details>
      )}
      <div className="actions">
        {r && (
          <button
            className="primary"
            onClick={() => open({ kind: "schedule", recipe: r, again: e })}
          >
            <RefreshCw />
            Cook again
          </button>
        )}
        {r && (
          <button
            className="secondary"
            onClick={() => open({ kind: "recipe", recipe: r })}
          >
            <BookOpen />
            Recipe
          </button>
        )}
        {e.plan_id ? (
          <button
            className="link"
            onClick={() =>
              void run(
                () => refresh(e.plan_id!),
                () => go("Planner"),
              )
            }
          >
            Open original plan
          </button>
        ) : (
          <button className="link" onClick={() => remove(!deleting)}>
            Remove record
          </button>
        )}
      </div>
      {deleting && (
        <button
          className="danger"
          disabled={busy}
          onClick={() =>
            save(
              url,
              "DELETE",
              undefined,
              "Archived meal, photo and shares removed.",
              close,
            )
          }
        >
          Delete archived record, photo and shares
        </button>
      )}
    </Sheet>
  );
}
export function Circle() {
  const {
    kitchen: k,
    path,
    open,
    run,
    save,
    refresh,
    notify,
    busy,
    go,
  } = useSigned();
  const [username, change] = useState(""),
    [report, setReport] = useState(""),
    [reason, write] = useState(""),
    [view, select] = useState("All");
  if (demo)
    return (
      <Empty
        heading="Cook with friends"
        icon={<Users />}
        action={<ReceiveCode />}
      >
        Open a friend's recipe or plan code here. Find a code on a recipe or in
        the planner. Connected kitchens also support messages, photos and shared
        grocery lists.
      </Empty>
    );
  if (k.guest)
    return (
      <Empty
        heading="Save your kitchen to connect"
        icon={<Users />}
        action={
          <div className="actions">
            <ReceiveCode />
            <button
              className="secondary"
              onClick={() => open({ kind: "claim" })}
            >
              Save guest kitchen
            </button>
          </div>
        }
      >
        Invite a friend by username. Sharing requires both people to agree.
      </Empty>
    );
  const people = k.circle.people;
  function action(name: string, act: string) {
    if (
      ["block", "remove"].includes(act) &&
      !confirm(
        "Remove access and delete all shares and replies between you and " +
          name +
          "?",
      )
    )
      return;
    save(
      path + "/circle/people",
      "POST",
      { username: name, action: act, reason },
      act === "report" ? "Reported and blocked." : "Connections updated.",
      () => {
        setReport("");
        write("");
      },
    );
  }
  const visible = k.circle.items.filter(
    (i) =>
      view === "All" ||
      (view === "Received" && !i.sent) ||
      (view === "Sent" && i.sent) ||
      (view === "Lists" && i.kind === "shopping"),
  );
  return (
    <div className="page-stack">
      <div className="toolbar">
        <ReceiveCode />
        <div className="chips">
          {["All", "Received", "Sent", "Lists"].map((t) => (
            <button
              className={"choice" + (view === t ? " selected" : "")}
              aria-pressed={view === t}
              key={t}
              onClick={() => select(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          className="secondary"
          disabled={busy}
          onClick={() =>
            void run(
              () => refresh(),
              () => notify("Shares refreshed."),
            )
          }
        >
          <RefreshCw />
          Refresh
        </button>
      </div>
      <div className="plan-columns circle-columns">
        <section className="stack">
          {visible.length ? (
            visible.map((item) => <Post key={item.id} item={item} />)
          ) : (
            <Empty
              heading="A table for friends"
              icon={<MessageCircle />}
              action={
                <button className="secondary" onClick={() => go("Recipes")}>
                  Browse recipes
                </button>
              }
            >
              Share a dish, a copy of a plan or a live list with one person at a
              time. Your private journal stays with you.
            </Empty>
          )}
        </section>
        <div className="stack side-blocks">
          <form
            className="inset stack"
            onSubmit={(e) => {
              e.preventDefault();
              save(
                path + "/circle/people",
                "POST",
                { username, action: "invite" },
                "Friend request sent.",
                () => change(""),
              );
            }}
          >
            <h3>Invite a cook</h3>
            <label>
              Exact username
              <input
                required
                value={username}
                onChange={(e) => change(e.target.value)}
                autoCapitalize="none"
                placeholder="Friend's username"
              />
            </label>
            <Submit>
              <UserPlus />
              Send request
            </Submit>
            <small>You're signed in as {k.username}.</small>
          </form>
          <section className="inset stack">
            <h3>Connections</h3>
            {!people.length && <small>Friends and requests appear here.</small>}
            {people.map((p) => (
              <div className="connection" key={p.username}>
                <b>{p.username}</b>
                <small>
                  {p.state === "pending"
                    ? p.sent
                      ? "Invite sent"
                      : "Wants to connect"
                    : p.state === "blocked"
                      ? "Blocked"
                      : "Friends"}
                </small>
                <div className="actions">
                  {p.state === "pending" && !p.sent && (
                    <button
                      className="secondary"
                      onClick={() => action(p.username, "accept")}
                    >
                      Accept
                    </button>
                  )}
                  <button
                    className="link"
                    onClick={() => action(p.username, "remove")}
                  >
                    {p.state === "blocked"
                      ? "Unblock"
                      : p.state === "pending"
                        ? p.sent
                          ? "Cancel"
                          : "Decline"
                        : "Remove"}
                  </button>
                  {p.state !== "blocked" && (
                    <>
                      <button
                        className="link"
                        onClick={() => action(p.username, "block")}
                      >
                        Block
                      </button>
                      <button
                        className="link"
                        onClick={() => setReport(p.username)}
                      >
                        Report
                      </button>
                    </>
                  )}
                </div>
                {report === p.username && (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      action(p.username, "report");
                    }}
                  >
                    <label>
                      Reason for report
                      <input
                        required
                        value={reason}
                        onChange={(e) => write(e.target.value)}
                        maxLength={400}
                      />
                    </label>
                    <small>
                      Records a report on this server, removes shared content
                      and blocks this account. This local build has no staffed
                      moderation service.
                    </small>
                    <Submit variant="danger">Report and block</Submit>
                  </form>
                )}
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
function Post({ item: i }: { item: Shared }) {
  const {
    recipe,
    open,
    kitchen: k,
    path,
    save,
    run,
    refresh,
    go,
    notify,
  } = useSigned();
  const [reply, write] = useState(""),
    [start, setDate] = useState(today()),
    [people, servings] = useState(i.body.plan?.servings || 2);
  const r = i.body.recipe_id ? recipe(i.body.recipe_id) : null;
  const target = path + "/circle/shares/" + i.id;
  const names = {
    recipe: "Recipe",
    photo: "Cooked meal",
    shopping: "Live shopping list",
    plan: "Dinner plan",
  };
  const name = i.sent ? i.recipient : i.sender;
  return (
    <article className="inset stack post">
      <div className="between">
        <div className="inline">
          <span className="avatar">{name[0].toUpperCase()}</span>
          <div>
            <b>
              {i.sent ? "To " : "From "}
              {name}
            </b>
            <small>
              {names[i.kind]} / {date(i.created_at)}
            </small>
          </div>
        </div>
        <button
          className="icon"
          aria-label="Remove share"
          onClick={() => {
            if (confirm("Remove this share and replies for both people?"))
              save(target, "DELETE", undefined, "Share removed.");
          }}
        >
          <X />
        </button>
      </div>
      {i.body.photo && (
        <img
          className="journal-photo"
          src={base + target + "/photo"}
          alt={"Meal shared by " + i.sender}
        />
      )}
      {i.body.message && <p>{i.body.message}</p>}
      {r && (
        <button
          className="plan-dish"
          onClick={() => open({ kind: "recipe", recipe: r })}
        >
          <img className="thumb" src={food(r.image)} alt="" />
          <span>
            {r.name}
            <small>{r.prep_time_minutes} minutes</small>
          </span>
          <ChevronRight />
        </button>
      )}
      {r?.matches_diet === false && !i.sent && (
        <p className="warning">
          This shared recipe conflicts with your current settings.
        </p>
      )}
      {r?.matches_diet === false && !i.sent && r.meal_type === "dinner" && (
        <button
          className="secondary"
          onClick={() => open({ kind: "portable", code: "MC1/R/" + r.id })}
        >
          Find a version that fits
        </button>
      )}
      {r && r.matches_diet !== false && !i.sent && (
        <div className="actions">
          <button
            className="secondary"
            disabled={k.favorites.includes(r.id)}
            onClick={() => save(target + "/save", "POST", {}, "Recipe saved.")}
          >
            <Heart />
            {k.favorites.includes(r.id) ? "Saved" : "Save recipe"}
          </button>
          {r.meal_type === "dinner" && r.eligible && (
            <button
              className="primary"
              onClick={() => open({ kind: "schedule", recipe: r })}
            >
              Add to plan
            </button>
          )}
        </div>
      )}
      {i.kind === "shopping" && (
        <button
          className="secondary"
          onClick={() => open({ kind: "shared", share: i })}
        >
          <ShoppingBasket />
          Open shared list
        </button>
      )}
      {i.body.plan && (
        <>
          <h3>{i.body.plan.days} dinners</h3>
          {i.body.plan.recipe_ids.map((id, n) => {
            const r = recipe(id);
            return r ? (
              <button
                key={n}
                className="plan-dish"
                onClick={() => open({ kind: "recipe", recipe: r })}
              >
                <img className="thumb" src={food(r.image)} alt="" />
                <span>{r.name}</span>
              </button>
            ) : null;
          })}
          {!i.sent &&
          i.body.plan.recipe_ids.some(
            (id) => recipe(id)?.matches_diet === false,
          ) ? (
            <button
              className="secondary"
              onClick={() =>
                open({ kind: "portable", code: codeForWeek(i.body.plan!) })
              }
            >
              Review and adapt this plan
            </button>
          ) : (
            !i.sent && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    async () => {
                      const x = await api<{ plan_id: string }>(
                        target + "/save",
                        "POST",
                        { start_date: start, servings: people },
                      );
                      await refresh(x.plan_id);
                    },
                    () => {
                      go("Planner");
                      notify("Saved a copy with your own shopping list.");
                    },
                  );
                }}
              >
                <div className="two">
                  <label>
                    Start date
                    <input
                      type="date"
                      required
                      value={start}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <label>
                    People
                    <input
                      type="number"
                      min="1"
                      max="8"
                      required
                      value={people}
                      onChange={(e) => servings(+e.target.value)}
                    />
                  </label>
                </div>
                <Submit>Copy plan</Submit>
              </form>
            )
          )}
        </>
      )}
      {i.replies.map((comment) => (
        <p key={comment.id} className="quiet">
          <b>{comment.username}</b> {comment.body}
        </p>
      ))}
      <form
        className="inline"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            target + "/replies",
            "POST",
            { message: reply },
            "Reply sent.",
            () => write(""),
          );
        }}
      >
        <input
          value={reply}
          onChange={(e) => write(e.target.value)}
          required
          placeholder="Write a reply..."
          aria-label="Reply"
          maxLength={400}
        />
        <Submit variant="secondary">Reply</Submit>
      </form>
    </article>
  );
}
export function Share({
  target: t,
}: {
  target: Extract<Modal, { kind: "share" }>;
}) {
  const { kitchen: k, go, path, run, notify, refresh } = useSigned();
  const users = k.circle.people.filter((p) => p.state === "friends");
  const [username, choose] = useState(users[0]?.username || ""),
    [message, write] = useState(""),
    [photo, include] = useState(false);
  const desc = {
    plan: "Send a copy of the dinners and portions. Shopping data, progress and notes stay private.",
    shopping:
      "Your friend can see and check all items on this list, including extras and later changes. Only you can record purchases.",
    photo:
      "Only the dish and what you add below will be shared. Your notes stay private.",
    recipe: "Send the recipe and a personal tip.",
  };
  function send() {
    void run(
      async () => {
        if (
          t.recipe?.custom &&
          !k.recipes.some((r) => r.id === t.recipe?.id && !r.shared_only)
        )
          await api(path + "/studio/save", "POST", { recipe_id: t.recipe.id });
        await api(path + "/circle/shares", "POST", {
          kind: t.type,
          username,
          message,
          photo,
          recipe_id: t.recipe?.id,
          plan_id: t.plan?.id,
          entry_id: t.event?.entry_id,
          version: t.plan?.version,
        });
        await refresh();
      },
      () => {
        go("Friends");
        notify("Shared with " + username + ".");
      },
    );
  }
  return (
    <Sheet title="Share with a friend">
      {!users.length ? (
        <Empty
          icon={<Users />}
          heading="Connect first"
          action={
            <button className="primary" onClick={() => go("Friends")}>
              Find friends
            </button>
          }
        >
          Both of you need to accept before you can share.
        </Empty>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <p>{desc[t.type]}</p>
          <label>
            Send to
            <select value={username} onChange={(e) => choose(e.target.value)}>
              {users.map((p) => (
                <option key={p.username}>{p.username}</option>
              ))}
            </select>
          </label>
          {t.event?.photo && (
            <label className="check">
              <input
                type="checkbox"
                checked={photo}
                onChange={(e) => include(e.target.checked)}
              />
              Include my photo
            </label>
          )}
          <label>
            Tip or message
            <input
              value={message}
              onChange={(e) => write(e.target.value)}
              maxLength={400}
              placeholder="Optional"
            />
          </label>
          <Submit>
            <Share2 />
            Share with {username}
          </Submit>
        </form>
      )}
    </Sheet>
  );
}
export function SharedList({ share }: { share: Shared }) {
  const { path, busy, run, refresh } = useSigned();
  const url = path + "/circle/shares/" + share.id + "/list";
  const { value, error, update, retry } = useFetch<{
    version: number;
    items: ListItem[];
  }>(url, 5000);
  return (
    <Sheet title="Shared shopping list" eyebrow={"From " + share.sender}>
      {error && <p className="warning">{error}</p>}
      {value ? (
        <>
          <div className="between">
            <small>
              Checks sync while this list is open. Only {share.sender} can add
              stock.
            </small>
            <button className="icon" aria-label="Refresh list" onClick={retry}>
              <RefreshCw />
            </button>
          </div>
          {!value.items.length && <p>Nothing left to buy.</p>}
          {value.items.map((i) => (
            <label className="check simple-row" key={i.key}>
              <input
                type="checkbox"
                disabled={busy}
                checked={i.checked}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void run(async () => {
                    const result = await api<typeof value>(url, "PATCH", {
                      version: value.version,
                      key: i.key,
                      checked,
                    });
                    await refresh();
                    return result;
                  }, update);
                }}
              />
              {title(i.name)} / {measure(i)}
            </label>
          ))}
        </>
      ) : (
        !error && <Loading />
      )}
    </Sheet>
  );
}
