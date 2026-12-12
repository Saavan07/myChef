import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X, ArrowLeft, ChevronRight, Check, LoaderCircle } from "lucide-react";
import {
  type Catalog,
  type Kitchen,
  type Modal,
  type Settings,
  type Tab,
  type Recipe,
  readable,
} from "./model";
import { api, ApiError } from "./api";

export type AppState = {
  kitchen: Kitchen | null;
  catalog: Catalog;
  settings: Settings;
  tab: Tab;
  modal: Modal | null;
  stack: Modal[];
  open: (modal: Modal) => void;
  close: () => void;
  back: () => void;
  go: (tab: Tab) => void;
  replace: (modal: Modal) => void;
  notify: (message: string) => void;
  problem: (message: string) => void;
  busy: boolean;
  run: <T>(
    task: () => Promise<T>,
    success?: (value: T) => void,
  ) => Promise<void>;
  refresh: (id?: string) => Promise<void>;
  login: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  path: string;
  planPath: string;
  recipe: (id: string) => Recipe | undefined;
  begin: (next?: Tab, then?: Modal, saveRecipe?: string) => void;
  toast: ReactNode;
  save: (
    path: string,
    method?: string,
    body?: unknown,
    notice?: string,
    after?: () => void,
  ) => void;
  search: string;
  setSearch: (query: string) => void;
};
export const Context = createContext<AppState | null>(null);
export function useApp() {
  const c = useContext(Context);
  if (!c) throw Error("No kitchen context");
  return c;
}
export function useSigned() {
  const app = useApp();
  if (!app.kitchen) throw Error("Sign in required");
  return { ...app, kitchen: app.kitchen };
}
export function useFetch<T>(path: string, period = 0) {
  const [value, set] = useState<T | null>(null),
    [error, fail] = useState("");
  const [token, retry] = useState(0);
  const running = useRef(0);
  useEffect(() => {
    let active = true;
    async function load() {
      const request = ++running.current;
      try {
        const data = await api<T>(path);
        if (active && running.current === request) {
          set(data);
          fail("");
        }
      } catch (e) {
        if (active && running.current === request) {
          fail(readable(e));
          if (e instanceof ApiError && [401, 403, 404, 422].includes(e.status))
            set(null);
        }
      }
    }
    set(null);
    fail("");
    void load();
    const clock = period
      ? setInterval(() => {
          if (!document.hidden) void load();
        }, period)
      : null;
    return () => {
      active = false;
      if (clock) clearInterval(clock);
    };
  }, [path, period, token]);
  return {
    value,
    error,
    retry: () => retry((v) => v + 1),
    update: (next: T) => {
      running.current++;
      set(next);
    },
  };
}
export function Sheet({
  title,
  children,
  wide = false,
  eyebrow,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  eyebrow?: string;
}) {
  const { back, stack, busy, toast } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    const active = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>("[data-focus]")?.focus();
    const close = (event: Event) => event.preventDefault();
    element.addEventListener("cancel", close);
    return () => {
      element.removeEventListener("cancel", close);
      element.close();
      if (active instanceof HTMLElement && active.isConnected)
        active.focus({ preventScroll: true });
    };
  }, []);
  const { close } = useApp();
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-labelledby="sheet-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          if (!busy) back();
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) back();
      }}
    >
      <div className="sheet-content">
        <header className="sheet-heading">
          {stack.length > 1 && (
            <button
              className="icon"
              onClick={back}
              disabled={busy}
              aria-label="Back"
            >
              <ArrowLeft />
            </button>
          )}
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id="sheet-title">{title}</h2>
          </div>
          <button
            className="icon"
            onClick={close}
            disabled={busy}
            aria-label="Close"
          >
            <X />
          </button>
        </header>
        <div id="sheet-alert">{toast}</div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  );
}
export function Empty({
  icon,
  heading,
  children,
  action,
}: {
  icon?: ReactNode;
  heading: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{heading}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function Row({
  icon,
  label,
  onClick,
  detail,
}: {
  icon?: ReactNode;
  label: string;
  onClick: () => void;
  detail?: string;
}) {
  return (
    <button className="action-row" onClick={onClick}>
      {icon}
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
      <ChevronRight />
    </button>
  );
}
export function Submit({
  children,
  disabled = false,
  variant = "primary",
}: {
  children: ReactNode;
  disabled?: boolean;
  variant?: string;
}) {
  const { busy } = useApp();
  return (
    <button className={variant} disabled={disabled || busy} type="submit">
      {busy ? <LoaderCircle className="spin" /> : null}
      {children}
    </button>
  );
}
export function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={"choice" + (selected ? " selected" : "")}
      aria-pressed={selected}
      onClick={onClick}
    >
      {selected && <Check size={16} />}
      {children}
    </button>
  );
}
export function Stepper({
  value,
  set,
  min = 1,
  max = 8,
  disabled = false,
  label,
}: {
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={"Fewer " + label}
        disabled={disabled || value <= min}
        onClick={() => set(value - 1)}
      >
        -
      </button>
      <output aria-label={label}>{value}</output>
      <button
        type="button"
        aria-label={"More " + label}
        disabled={disabled || value >= max}
        onClick={() => set(value + 1)}
      >
        +
      </button>
    </div>
  );
}
export function Loading({ text = "Opening your kitchen" }: { text?: string }) {
  return (
    <div role="status" className="loading">
      <LoaderCircle className="spin" />
      {text}
    </div>
  );
}
