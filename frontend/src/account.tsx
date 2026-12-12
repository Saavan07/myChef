import { useState } from "react";
import {
  ArrowRight,
  Check,
  LogOut,
  SlidersHorizontal,
  KeyRound,
  Download,
  Lock,
  Info,
  Trash2,
  RefreshCw,
  Copy,
} from "lucide-react";
import { api, base, demo } from "./api";
import { type Session, title } from "./model";
import { useApp, useSigned, Sheet, Choice, Submit, Row } from "./context";
type Mode = "login" | "register" | "claim" | "recover";
export function Auth({ mode }: { mode: Mode }) {
  const { path, login, go, run, replace, open, notify, begin, tab, busy } =
    useApp();
  const [username, name] = useState(""),
    [pw, secret] = useState(""),
    [code, type] = useState("");
  const heading = {
    login: "Welcome back",
    register: "Create your kitchen",
    claim: "Save your kitchen",
    recover: "Reset your password",
  };
  const action = {
    login: "Sign in",
    register: "Create account",
    claim: "Save kitchen",
    recover: "Reset password",
  };
  function submit() {
    void run(
      async () => {
        const result = await api<Session>(
          mode === "claim" ? path + "/claim" : "/" + mode,
          "POST",
          {
            username,
            password: pw,
            code: mode === "recover" ? code : undefined,
          },
        );
        if (mode !== "recover") await login(result.user_id);
      },
      () => {
        if (mode === "recover") {
          replace({ kind: "login" });
          notify("Password reset. Sign in and generate a new recovery code.");
          return;
        }
        go(mode === "claim" ? tab : "Today");
        if (mode === "register") open({ kind: "settings" });
        else notify(mode === "claim" ? "Your kitchen is saved." : "Signed in.");
      },
    );
  }
  return (
    <Sheet title={heading[mode]}>
      {mode === "claim" && (
        <p>
          Keep your plans, pantry, favorites and cooking journal with a
          permanent username.
        </p>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label>
          Username
          <input
            data-focus
            name="username"
            autoComplete="username"
            value={username}
            required
            minLength={mode === "login" ? 1 : 3}
            maxLength={40}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        {mode === "recover" && (
          <label>
            One-use recovery code
            <input
              autoComplete="off"
              value={code}
              required
              maxLength={60}
              onChange={(e) => type(e.target.value)}
            />
          </label>
        )}
        <label>
          {mode === "recover" ? "New password" : "Password"}
          <input
            type="password"
            name="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            value={pw}
            required
            minLength={mode === "login" ? 1 : 12}
            maxLength={128}
            onChange={(e) => secret(e.target.value)}
          />
          {mode !== "login" && <small>Use at least 12 characters.</small>}
        </label>
        <Submit>
          {action[mode]} <ArrowRight />
        </Submit>
      </form>
      {mode === "login" ? (
        <>
          <div className="between">
            <button
              className="link"
              onClick={() => replace({ kind: "register" })}
            >
              Create account
            </button>
            <button
              className="link"
              onClick={() => replace({ kind: "recover" })}
            >
              Use recovery code
            </button>
          </div>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => begin(tab)}
          >
            Try a sample week
          </button>
          <small>
            Try a guest kitchen for 24 hours. Save it to keep your changes.
          </small>
        </>
      ) : (
        mode !== "claim" && (
          <button className="link" onClick={() => replace({ kind: "login" })}>
            Back to sign in
          </button>
        )
      )}
      {mode !== "login" && (
        <small>
          Create a recovery code in Kitchen settings after signing in. Keep it
          somewhere private. There is no email reset.
        </small>
      )}
      <button className="link" onClick={() => open({ kind: "privacy" })}>
        About your data
      </button>
    </Sheet>
  );
}
export function Preferences() {
  const {
    settings,
    kitchen: k,
    save,
    path,
    back,
    close,
    stack,
    problem,
  } = useSigned();
  const [diets, choose] = useState(k.dietary_preferences),
    [excluded, avoid] = useState(k.dietary_restrictions),
    [query, type] = useState("");
  const popular = [
    "dairy",
    "egg",
    "soy",
    "peanut",
    "tree nuts",
    "fish",
    "shellfish",
    "wheat",
    "sesame",
    "gluten",
  ];
  const input = query.toLowerCase().trim();
  const options = input
    ? settings.exclusions.filter((x) => x.includes(input)).slice(0, 15)
    : popular;
  function add(name: string) {
    if (!settings.exclusions.includes(name))
      return problem("Pick a recognized ingredient or group to exclude it.");
    avoid(Array.from(new Set([...excluded, name])));
    type("");
  }
  function submit() {
    if (query.trim())
      return problem(
        "Add the ingredient to exclusions or clear the search first.",
      );
    save(
      path + "/preferences",
      "POST",
      { dietary_preferences: diets, dietary_restrictions: excluded },
      "Dietary settings saved.",
      stack.length > 1 ? back : close,
    );
  }
  return (
    <Sheet title="Dietary settings">
      <p>
        Every dinner must match all selected diets and avoid all your
        exclusions. Existing plans will flag conflicts.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="stack compact">
          <h3>Choose diets</h3>
          <div className="chips">
            {settings.diets.map((t) => (
              <Choice
                key={t}
                selected={diets.includes(t)}
                onClick={() =>
                  choose(
                    diets.includes(t)
                      ? diets.filter((x) => x !== t)
                      : [...diets, t],
                  )
                }
              >
                {title(t)}
              </Choice>
            ))}
          </div>
        </div>
        <div className="stack compact">
          <h3>Ingredients to avoid</h3>
          <div className="chips">
            {excluded.map((x) => (
              <button
                type="button"
                key={x}
                className="choice selected"
                onClick={() => avoid(excluded.filter((y) => y !== x))}
              >
                {title(x)} <span aria-label="Remove">x</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            value={query}
            placeholder="Search ingredients or groups"
            aria-label="Search exclusions"
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && input) {
                e.preventDefault();
                add(input);
              }
            }}
          />
          <div className="chips">
            {options
              .filter((x) => !excluded.includes(x))
              .map((x) => (
                <button
                  type="button"
                  className="choice"
                  key={x}
                  onClick={() => add(x)}
                >
                  + {title(x)}
                </button>
              ))}
          </div>
          {input && !options.length && (
            <small>
              That ingredient isn't recognized. Check the spelling or try a
              broader group.
            </small>
          )}
        </div>
        <p className="warning">
          These filters use recipe tags and known ingredient groups. Always
          check labels, substitutions and cross-contact. myChef cannot certify
          allergy safety.
        </p>
        <Submit>
          <Check />
          Save preferences
        </Submit>
      </form>
    </Sheet>
  );
}
export function Account() {
  const { kitchen: k, path, signOut, run, open, notify, refresh } = useSigned();
  const [mode, set] = useState(""),
    [pw, secret] = useState(""),
    [newPw, change] = useState(""),
    [value, confirm] = useState(""),
    [code, recovery] = useState("");
  if (demo)
    return (
      <Sheet title="Offline demo" eyebrow="Kitchen settings">
        <p>
          Try planning, swapping and cooking in this tab. Changes reset when you
          reload. No account or API key is needed.
        </p>
        <Row
          icon={<SlidersHorizontal />}
          label="Dietary preferences"
          detail="Filter your dinners and shopping list."
          onClick={() => open({ kind: "settings" })}
        />
        <Row
          icon={<Info />}
          label="About & privacy"
          onClick={() => open({ kind: "privacy" })}
        />
        <Row
          icon={<RefreshCw />}
          label="Reset demo"
          detail="Start again with the sample kitchen."
          onClick={() => {
            if (
              window.confirm(
                "Erase your demo changes and reload the sample kitchen?",
              )
            ) {
              location.hash = "today";
              location.reload();
            }
          }}
        />
      </Sheet>
    );
  function choose(tab: string) {
    set(tab);
    secret("");
    change("");
    confirm("");
    recovery("");
  }
  function submit() {
    void run(async () => {
      if (mode === "remove") {
        await api(path, "DELETE", { confirm: value, password: pw });
        await signOut();
        return;
      }
      if (mode === "password") {
        await api(path + "/password", "POST", {
          password: pw,
          new_password: newPw,
        });
        choose("");
        notify("Password changed. Generate a new recovery code.");
        return;
      }
      const result = await api<{ code: string }>(
        path + "/recovery-code",
        "POST",
        { password: pw },
      );
      secret("");
      recovery(result.code);
    });
  }
  return (
    <Sheet
      title={k.guest ? "Guest kitchen" : k.username}
      eyebrow="Kitchen settings"
    >
      {k.guest && (
        <div className="inset stack">
          <p>
            Guest kitchens expire in 24 hours. Save yours to keep changes and
            connect with friends.
          </p>
          <button className="primary" onClick={() => open({ kind: "claim" })}>
            Save kitchen
          </button>
        </div>
      )}
      {!mode ? (
        <div>
          <Row
            icon={<SlidersHorizontal />}
            label="Dietary preferences"
            detail={
              [
                ...k.dietary_preferences,
                ...k.dietary_restrictions.map((x) => "No " + x),
              ].join(", ") || "No restrictions selected"
            }
            onClick={() => open({ kind: "settings" })}
          />
          {!k.guest && (
            <>
              <Row
                icon={<KeyRound />}
                label="Generate recovery code"
                detail="Keep one safe if you forget your password."
                onClick={() => choose("recovery")}
              />
              <Row
                icon={<Lock />}
                label="Change password"
                onClick={() => choose("password")}
              />
            </>
          )}
          <a
            className="action-row"
            href={base + path + "/export"}
            download="mychef.json"
          >
            <Download />
            <span>
              Download kitchen data
              <small>
                Includes notes and plans. Download photos from your journal.
              </small>
            </span>
            <ArrowRight />
          </a>
          <Row
            icon={<RefreshCw />}
            label="Refresh kitchen"
            onClick={() =>
              void run(
                () => refresh(),
                () => notify("Kitchen refreshed."),
              )
            }
          />
          <Row
            icon={<Info />}
            label="About & privacy"
            onClick={() => open({ kind: "privacy" })}
          />
          <Row
            icon={<LogOut />}
            label={k.guest ? "Leave guest kitchen" : "Sign out"}
            onClick={() => {
              if (!k.guest || confirmGuest()) void run(signOut);
            }}
          />
          <Row
            icon={<Trash2 />}
            label="Delete account"
            onClick={() => choose("remove")}
          />
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <h3>
            {mode === "remove"
              ? "Delete account"
              : mode === "password"
                ? "Change password"
                : "Recovery code"}
          </h3>
          {mode === "remove" && (
            <p className="warning">
              Permanently delete your plans, journal, pictures, prices,
              connections, replies and shared posts. Copies others have already
              saved remain in their accounts.
            </p>
          )}
          {mode === "recovery" && (
            <p>
              The new code replaces any previous code. It will only be shown
              once.
            </p>
          )}
          {!k.guest && !code && (
            <label>
              Current password
              <input
                required
                type="password"
                value={pw}
                autoComplete="current-password"
                onChange={(e) => secret(e.target.value)}
              />
            </label>
          )}
          {mode === "password" && (
            <label>
              New password
              <input
                required
                minLength={12}
                maxLength={128}
                type="password"
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => change(e.target.value)}
              />
              <small>
                This signs out other sessions and invalidates old recovery
                codes.
              </small>
            </label>
          )}
          {mode === "remove" && (
            <label>
              Type DELETE to confirm
              <input
                required
                pattern="DELETE"
                value={value}
                onChange={(e) => confirm(e.target.value)}
              />
            </label>
          )}
          {code ? (
            <div className="inset stack">
              <code>{code}</code>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  void run(
                    () => navigator.clipboard.writeText(code),
                    () => notify("Copied. Keep this code private."),
                  )
                }
              >
                <Copy />
                Copy code
              </button>
            </div>
          ) : (
            <Submit variant={mode === "remove" ? "danger" : "primary"}>
              {mode === "remove"
                ? "Permanently delete account"
                : mode === "password"
                  ? "Update password"
                  : "Generate code"}
            </Submit>
          )}
          <button type="button" className="link" onClick={() => choose("")}>
            Back to settings
          </button>
        </form>
      )}
      {!mode && (
        <div className="inset stack">
          <h3>AI usage</h3>
          <small>
            {k.assistant
              ? "Optional AI is connected. Choose AI explicitly in the helper or recipe studio."
              : "AI is off. The local helper uses no API credits."}
          </small>
          {k.usage.map((u) => (
            <p key={u.model}>
              {u.model} in the last 30 days: {u.requests} attempts, {u.measured}{" "}
              with usage, {u.input_tokens} input and {u.output_tokens} output
              tokens.
            </p>
          ))}
        </div>
      )}
    </Sheet>
  );
}
function confirmGuest() {
  return window.confirm(
    "Leaving signs you out of this guest kitchen permanently. Save it first to keep changes. Leave now?",
  );
}
export function Privacy() {
  return (
    <Sheet title="About myChef">
      {demo ? (
        <>
          <h3>Offline demo</h3>
          <p>
            Recipes, pictures and planning tools run from this file. Kitchen
            data stays in the current tab until you reload. Connected accounts,
            photo uploads, sharing and AI requests are available in other
            versions. External links open only when selected.
          </p>
        </>
      ) : (
        <>
          <h3>What stays in your kitchen</h3>
          <p>
            The server stores your account, preferences, plans, grocery prices,
            notes and photos. Sessions use an HttpOnly cookie. This browser
            remembers which plan you opened. It can also cache the public recipe
            book and illustrations for offline reading. Private kitchen data
            stays out of that cache. Guests expire after 24 hours and are
            cleaned up on server startup and hourly.
          </p>
          <p>
            You choose what to send to a friend. Shared lists include extras and
            update as you shop. Copies of shared recipes and plans are
            independent. Photos are resized and metadata is removed. Store
            reviews are visible to signed-in users.
          </p>
          <p>
            Use Kitchen settings to download data or delete your account.
            Download photos individually from Journal. Block a connection to
            remove your shared thread.
          </p>
          <h3>Optional services</h3>
          <p>
            The local helper uses recipe rules. Choosing AI sends your request
            and relevant dietary, pantry and planning information to OpenAI. The
            server tracks requests and token counts. In-app store search sends
            your location query to Google Places. Voice recognition can use your
            device provider’s service. Voice and Maps work only when you choose
            them.
          </p>
        </>
      )}
      <h3>Check before you cook</h3>
      <p>
        Images are generated illustrations. Nutrition estimates use{" "}
        <a
          href="https://fdc.nal.usda.gov/download-datasets/"
          target="_blank"
          rel="noreferrer"
        >
          USDA FoodData Central
        </a>{" "}
        and approximate serving weights. Prices use examples or your own
        observations. Check packages for allergens and cross-contact. Cooking
        times are approximate. Verify{" "}
        <a
          href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures"
          target="_blank"
          rel="noreferrer"
        >
          internal temperatures
        </a>{" "}
        with a thermometer.
      </p>
    </Sheet>
  );
}
