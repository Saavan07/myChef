import { asset, demo, food } from "./api";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  BookOpen,
  Home,
  ShoppingBasket,
  Carrot,
  NotebookPen,
  Users,
  Search,
  ArrowRight,
  UserRound,
  Check,
  AlertCircle,
  MoreHorizontal,
  ChevronDown,
  RefreshCw,
  MessageCircle,
  PanelLeftClose,
} from "lucide-react";
import { Context, Loading, useApp, type AppState, Sheet, Row } from "./context";
import { base, api, ApiError } from "./api";
import {
  type Session,
  type Kitchen,
  type Catalog,
  type Modal,
  type Tab,
  type Settings,
  today,
  readable,
} from "./model";
import { Account, Auth, Preferences, Privacy } from "./account";
import { ReadCode, SendCode } from "./cards";
import { HomePage, Recipes, Details, Studio } from "./recipes";
import { Planner, PlanForm, Schedule, Swap, Manage, Helper } from "./planner";
import {
  Shopping,
  Pantry,
  StockList,
  ItemForm,
  PriceBook,
  Stores,
  Purchases,
} from "./shopping";
import { Cook } from "./cook";
import {
  JournalPage,
  RecordSheet,
  Circle,
  Share,
  SharedList,
} from "./community";
import "./styles.css";

const tabs: Record<Tab, typeof Home> = {
  Today: Home,
  Planner: CalendarDays,
  Recipes: BookOpen,
  Shopping: ShoppingBasket,
  Pantry: Carrot,
  Journal: NotebookPen,
  Friends: Users,
};
const primary = ["Today", "Planner", "Recipes", "Shopping"] as Tab[];
const values = Object.keys(tabs) as Tab[];
function current(): Tab {
  return (
    values.find((t) => t.toLowerCase() === location.hash.substring(1)) ||
    "Today"
  );
}
let selection = "";
function key(id: string) {
  return "mychef.plan." + id;
}
function readChoice(id: string) {
  try {
    if (demo) return selection;
    return localStorage.getItem(key(id)) || "";
  } catch {
    return "";
  }
}
function remember(id: string, plan?: string) {
  try {
    if (demo) {
      selection = plan || "";
      return;
    }
    if (plan) localStorage.setItem(key(id), plan);
    else localStorage.removeItem(key(id));
  } catch {
    /* Session-only selection */
  }
}
function Screen() {
  const [catalog, setCatalog] = useState<Catalog | null>(null),
    [settings, setSettings] = useState<Settings | null>(null);
  const [kitchen, setKitchen] = useState<Kitchen | null>(null);
  const [stack, changeStack] = useState<Modal[]>([]);
  const [tab, select] = useState<Tab>(current);
  const [busy, pending] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const [alert, setAlert] = useState({ message: "", error: false });
  const [search, setSearch] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [offlineBook, browseOffline] = useState(false);
  const identity = useRef(""),
    counter = useRef(0),
    locked = useRef(false);
  const modal = stack.at(-1) || null;
  const path = kitchen ? "/users/" + kitchen.user_id : "";
  const planPath = path + "/meal-plans/" + (kitchen?.plan?.id || "");
  const notify = (message: string) => setAlert({ message, error: false });
  const problem = (message: string) => setAlert({ message, error: true });
  const open = (sheet: Modal) => {
    changeStack((old) => [...old, sheet]);
    notify("");
  };
  const replace = (sheet: Modal) => {
    changeStack((old) => [...old.slice(0, -1), sheet]);
    notify("");
  };
  const close = () => changeStack([]);
  const back = () => {
    changeStack((old) => old.slice(0, -1));
    notify("");
  };
  function go(t: Tab) {
    close();
    select(t);
    const hash = "#" + t.toLowerCase();
    if (location.hash !== hash) history.pushState(null, "", hash);
    window.scrollTo(0, 0);
    document.getElementById("main")?.focus({ preventScroll: true });
  }
  function clear() {
    remember(identity.current);
    identity.current = "";
    counter.current++;
    setKitchen(null);
    setSearch("");
    setAlert({ message: "", error: false });
    go("Today");
    window.speechSynthesis?.cancel();
  }
  async function refresh(id?: string) {
    const userId = identity.current;
    if (!userId) return;
    const seq = ++counter.current;
    const selected = id ?? readChoice(userId);
    const data = await api<Kitchen>(
      "/users/" + userId + "/kitchen?plan=" + encodeURIComponent(selected),
    );
    if (userId !== identity.current || counter.current !== seq) return;
    setKitchen(data);
    remember(userId, data.plan?.id);
  }
  async function login(id: string) {
    identity.current = id;
    await refresh();
  }
  async function signOut() {
    await api("/logout", "POST");
    clear();
    notify("Signed out.");
  }
  async function run<T>(task: () => Promise<T>, success?: (value: T) => void) {
    if (locked.current) return;
    locked.current = true;
    pending(true);
    notify("");
    try {
      const result = await task();
      success?.(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409)
        await refresh().catch(() => {});
      problem(readable(e));
    } finally {
      locked.current = false;
      pending(false);
    }
  }
  function save(
    target: string,
    method = "POST",
    body?: unknown,
    notice = "Saved.",
    after?: () => void,
  ) {
    void run(
      async () => {
        await api(target, method, body);
        await refresh();
      },
      () => {
        after?.();
        notify(notice);
      },
    );
  }
  function begin(next: Tab = "Today", then?: Modal, saveRecipe?: string) {
    void run(
      async () => {
        const session = await api<Session>("/guest", "POST", {
          start_date: today(),
        });
        if (saveRecipe)
          await api(
            "/users/" + session.user_id + "/favorites/" + saveRecipe,
            "POST",
          );
        await login(session.user_id);
      },
      () => {
        go(next);
        if (then) open(then);
        if (saveRecipe) notify("Saved to favorites in your sample kitchen.");
      },
    );
  }
  useEffect(() => {
    const expired = () => {
      clear();
      problem("Your session ended. Sign in again to continue.");
    };
    const nav = () => {
      close();
      select(current());
      window.scrollTo(0, 0);
    };
    const onlineChange = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) return;
      if (identity.current) void refresh().catch((e) => problem(readable(e)));
      else
        void api<Session | null>("/session/current")
          .then(async (session) => {
            if (session && !identity.current) await login(session.user_id);
            browseOffline(false);
          })
          .catch((e) => problem(readable(e)));
    };
    window.addEventListener("session-ended", expired);
    window.addEventListener("popstate", nav);
    window.addEventListener("online", onlineChange);
    window.addEventListener("offline", onlineChange);
    void (async () => {
      try {
        const [catalog, options, session] = await Promise.all([
          api<Catalog>("/catalog"),
          api<Settings>("/dietary-options"),
          api<Session | null>("/session/current").catch((e) => {
            if (e.status === 0) {
              browseOffline(true);
              return null;
            }
            throw e;
          }),
        ]);
        setCatalog(catalog);
        setSettings(options);
        if (session) await login(session.user_id);
        setReady(true);
        if (
          !demo &&
          base === location.origin &&
          "serviceWorker" in navigator &&
          !window.__APP_CONFIG__?.disableOffline
        )
          void navigator.serviceWorker
            .register("/worker.js", { updateViaCache: "none" })
            .catch(() => {});
      } catch (e) {
        setError(readable(e));
      }
    })();
    return () => {
      window.removeEventListener("session-ended", expired);
      window.removeEventListener("popstate", nav);
      window.removeEventListener("online", onlineChange);
      window.removeEventListener("offline", onlineChange);
    };
  }, []);
  useEffect(() => {
    document.title = "myChef | " + tab;
  }, [tab]);
  useEffect(() => {
    if (alert.message && !alert.error) {
      const t = setTimeout(() => notify(""), 3900);
      return () => clearTimeout(t);
    }
  }, [alert]);
  useEffect(() => {
    if (!modal) return;
    const style = document.body.style;
    style.overflow = "hidden";
    return () => {
      style.overflow = "";
    };
  }, [!!modal]);
  useEffect(() => {
    if (demo || !kitchen || modal || (tab !== "Shopping" && tab !== "Friends"))
      return;
    const sync = () => {
      if (!document.hidden && !locked.current) void refresh().catch(() => {});
    };
    const timer = setInterval(sync, 8000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [tab, !!modal, kitchen?.user_id]);
  if (error)
    return (
      <main className="startup">
        <img src={asset("/mark.svg")} width="72" alt="myChef" />
        <h1>Can't open the kitchen</h1>
        <p>{error}</p>
        <button className="primary" onClick={() => location.reload()}>
          <RefreshCw />
          Try again
        </button>
      </main>
    );
  if (!ready || !catalog || !settings)
    return (
      <div className="startup">
        <img src={asset("/mark.svg")} width="72" alt="myChef" />
        <Loading />
      </div>
    );
  const recipe = (id: string) =>
    (kitchen?.recipes || catalog.recipes).find((r) => r.id === id);
  const toast = alert.message ? (
    <Alert
      message={alert.message}
      error={alert.error}
      clear={() => notify("")}
    />
  ) : null;
  const ctx: AppState = {
    tab,
    toast,
    catalog,
    kitchen,
    settings,
    stack,
    modal,
    path,
    planPath,
    begin,
    login,
    signOut,
    refresh,
    run,
    save,
    busy,
    open,
    close,
    back,
    go,
    replace,
    notify,
    problem,
    recipe,
    search,
    setSearch,
  };
  return (
    <Context.Provider value={ctx}>
      <div className="layout">
        <Navigation />
        <main id="main" tabIndex={-1}>
          <Top />
          {offlineBook ? (
            <p className="warning">
              Offline recipe book. Your account and dietary filters are
              unavailable. Check every ingredient before cooking.{" "}
              <button className="link" onClick={() => location.reload()}>
                Reconnect
              </button>
            </p>
          ) : (
            !demo &&
            !online && (
              <p className="warning">
                You're offline. Changes need a connection. Timers keep counting
                down.
              </p>
            )
          )}
          {tab === "Today" ? (
            <HomePage />
          ) : tab === "Recipes" ? (
            <Recipes />
          ) : !kitchen ? (
            <Start />
          ) : tab === "Planner" ? (
            <Planner />
          ) : tab === "Shopping" ? (
            <Shopping />
          ) : tab === "Pantry" ? (
            <Pantry />
          ) : tab === "Journal" ? (
            <JournalPage />
          ) : (
            <Circle />
          )}
        </main>
      </div>
      {modal && <Dialog key={stack.length + modal.kind} modal={modal} />}
      {!modal && toast}
    </Context.Provider>
  );
}
function Alert({
  message,
  error,
  clear,
}: {
  message: string;
  error: boolean;
  clear: () => void;
}) {
  return (
    <div
      className={"toast" + (error ? " error" : "")}
      role={error ? "alert" : "status"}
    >
      {error ? <AlertCircle /> : <Check />}
      <span>{message}</span>
      <button onClick={clear} aria-label="Dismiss message">
        Close
      </button>
    </div>
  );
}
function Logo() {
  const { go } = useApp();
  return (
    <button
      className="logo"
      onClick={() => go("Today")}
      aria-label="myChef home"
    >
      <img width={37} src={asset("/mark.svg")} alt="" />
      myChef
    </button>
  );
}
function Navigation() {
  const { go, tab, kitchen, open, begin, busy, setSearch } = useApp();
  const count =
    kitchen?.list?.shopping_list_items.filter((i) => !i.checked).length || 0;
  const [mini, compact] = useState(false);
  function nav(t: Tab) {
    const Icon = tabs[t];
    return (
      <button
        key={t}
        aria-current={tab === t ? "page" : undefined}
        onClick={() => {
          if (t === "Recipes") setSearch("");
          go(t);
        }}
        aria-label={t}
        title={t}
      >
        <Icon />
        <span>{t}</span>
        {t === "Shopping" && count > 0 && <b>{count}</b>}
        {t === "Friends" &&
          kitchen?.circle.people.some(
            (p) => !p.sent && p.state === "pending",
          ) && <i />}
      </button>
    );
  }
  return (
    <>
      <aside className={mini ? "mini" : ""}>
        <Logo />
        <nav aria-label="Main">{values.map(nav)}</nav>
        <div className="sidebar-end">
          <button
            className="ask"
            title="Ask myChef"
            onClick={() =>
              kitchen
                ? open({ kind: "helper" })
                : begin(tab, { kind: "helper" })
            }
            disabled={busy}
          >
            <MessageCircle />
            <span>Ask myChef</span>
          </button>
          {demo ? (
            <div className="guest-note">
              <b>Offline demo</b>
              <p>Changes last until you reload this tab.</p>
              <button onClick={() => open({ kind: "account" })}>
                Demo settings <ArrowRight />
              </button>
            </div>
          ) : (
            kitchen?.guest && (
              <div className="guest-note">
                <b>Guest kitchen</b>
                <p>Keep your sample week and changes past 24 hours.</p>
                <button onClick={() => open({ kind: "claim" })}>
                  Save kitchen <ArrowRight />
                </button>
              </div>
            )
          )}
          <button
            className="collapse"
            onClick={() => compact(!mini)}
            aria-label={mini ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeftClose />
            <span>Collapse</span>
          </button>
        </div>
      </aside>
      <nav className="mobile-nav" aria-label="Mobile">
        {primary.map(nav)}
        <button
          aria-current={!primary.includes(tab) ? "page" : undefined}
          onClick={() => open({ kind: "more" })}
        >
          <MoreHorizontal />
          More
        </button>
      </nav>
    </>
  );
}
function Top() {
  const { tab, kitchen, open, go, search, setSearch, busy, begin } = useApp();
  const titles = {
    Today: kitchen
      ? kitchen.plan
        ? "Your kitchen"
        : "Let's plan dinner"
      : "What's for dinner?",
    Planner: "Meal planner",
    Recipes: "Recipe book",
    Shopping: "Shopping list",
    Pantry: "My pantry",
    Journal: "Cooking journal",
    Friends: "Friends",
  };
  return (
    <>
      <div className="mobile-top">
        <Logo />
        <button
          className="icon"
          aria-label="Ask myChef"
          disabled={busy}
          onClick={() =>
            kitchen ? open({ kind: "helper" }) : begin(tab, { kind: "helper" })
          }
        >
          <MessageCircle />
        </button>
        <AccountButton />
      </div>
      <header className="page-header">
        <div>
          {tab === "Today" && (
            <p className="date-label">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
          )}
          <h1>{titles[tab]}</h1>
        </div>
        {tab !== "Recipes" && (
          <form
            className="top-search"
            onSubmit={(e) => {
              e.preventDefault();
              go("Recipes");
            }}
          >
            <Search />
            <input
              aria-label="Search recipes"
              placeholder="Search recipes..."
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
        )}
        <div className="desktop-account">
          <AccountButton />
        </div>
      </header>
    </>
  );
}
function AccountButton() {
  const { kitchen, open } = useApp();
  return kitchen ? (
    <button
      className="account-button"
      aria-label="Kitchen settings"
      onClick={() => open({ kind: "account" })}
    >
      <span className="avatar">
        {kitchen.guest ? <UserRound /> : kitchen.username[0].toUpperCase()}
      </span>
      <span>{demo ? "Demo" : kitchen.guest ? "Guest" : kitchen.username}</span>
      <ChevronDown />
    </button>
  ) : (
    <button className="secondary" onClick={() => open({ kind: "login" })}>
      Sign in
    </button>
  );
}
function Start() {
  const { begin, busy, open, tab } = useApp();
  return (
    <section className="start-card">
      <img src={food("bowl")} alt="" />
      <div>
        <h2>
          {tab === "Friends"
            ? "Cook with your people."
            : "Make this kitchen yours."}
        </h2>
        <p>
          {tab === "Friends"
            ? "Create an account to trade recipes, share what you cooked, and shop with friends."
            : "Try a five-dinner plan with a starter pantry, or create your own kitchen. Guest kitchens expire after 24 hours."}
        </p>
        <div className="actions">
          {tab !== "Friends" && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => begin(tab)}
            >
              Try a sample week
            </button>
          )}
          <button
            className={tab === "Friends" ? "primary" : "secondary"}
            onClick={() => open({ kind: "register" })}
          >
            Create account
          </button>
        </div>
      </div>
    </section>
  );
}
function Dialog({ modal: m }: { modal: Modal }) {
  const { kitchen, go, open, begin, busy } = useApp();
  if (m.kind === "more")
    return (
      <Sheet title="More">
        {values.slice(4).map((t) => {
          const Icon = tabs[t];
          return (
            <Row key={t} label={t} icon={<Icon />} onClick={() => go(t)} />
          );
        })}
        <Row
          label="Ask myChef"
          icon={<MessageCircle />}
          onClick={() =>
            kitchen
              ? open({ kind: "helper" })
              : !busy && begin("Today", { kind: "helper" })
          }
        />
        <Row
          label={kitchen ? "Kitchen settings" : "Sign in"}
          icon={<UserRound />}
          onClick={() => open({ kind: kitchen ? "account" : "login" })}
        />
        <Row
          label="About & privacy"
          onClick={() => open({ kind: "privacy" })}
        />
      </Sheet>
    );
  if (m.kind === "privacy") return <Privacy />;
  if (m.kind === "shareCode") return <SendCode code={m.code} title={m.title} />;
  if (m.kind === "recipe") return <Details recipe={m.recipe} />;
  if (
    m.kind === "login" ||
    m.kind === "register" ||
    m.kind === "claim" ||
    m.kind === "recover"
  )
    return <Auth mode={m.kind} />;
  if (!kitchen) return <StartDialog />;
  switch (m.kind) {
    case "account":
      return <Account />;
    case "portable":
      return <ReadCode initial={m.code} />;
    case "settings":
      return <Preferences />;
    case "planner":
      return <PlanForm initial={m.recipe} again={m.again} draft={m.draft} />;
    case "schedule":
      return <Schedule recipe={m.recipe} again={m.again} />;
    case "manage":
      return <Manage />;
    case "helper":
      return <Helper savings={m.savings} preview={m.preview} />;
    case "studio":
      return <Studio initial={m.components} />;
    case "swap":
      return <Swap entry={m.entry} />;
    case "stockList":
      return <StockList />;
    case "pantry":
      return <ItemForm item={m.item} />;
    case "extra":
      return <ItemForm extra />;
    case "buy":
      return <Purchases />;
    case "price":
      return <PriceBook />;
    case "stores":
      return <Stores />;
    case "cook":
      return <Cook entry={m.entry} />;
    case "record":
      return <RecordSheet event={m.event} />;
    case "share":
      return <Share target={m} />;
    case "shared":
      return <SharedList share={m.share} />;
    default:
      return null;
  }
}
function StartDialog() {
  return (
    <Sheet title="Try myChef">
      <Start />
    </Sheet>
  );
}
createRoot(document.getElementById("root")!).render(<Screen />);
