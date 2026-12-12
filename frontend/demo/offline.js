// Standalone preview. The real planner and the native offline adapter run
// entirely in memory. The entry point embeds images, fonts and app code.
import { run, fresh } from "../../ios/Rules/kitchen.js";
import { seedRecipes } from "../../backend/seedRecipes.js";
import { sample } from "../../backend/sample.js";
import { today } from "../src/model.ts";

const user = {
  ...fresh(),
  ...sample(today(), seedRecipes),
  id: "preview",
  username: "Demo",
};
let state = JSON.stringify(user);

window.__CHEF_DEMO__ = {
  assets: __INLINE_ASSETS__,
  request(path, method, payload) {
    if (path === "/session/current")
      return {
        value: { user_id: user.id, username: user.username, guest: true },
      };
    const url = new URL(path, "https://mychef.invalid");
    const route = url.pathname.replace(/^\/users\/preview\//, "/");
    const fields =
      route === "/kitchen" ? { plan: url.searchParams.get("plan") } : payload;
    if (payload instanceof Blob)
      return { error: "Photo uploads require the full app." };
    const result = JSON.parse(
      run(state, method, route, JSON.stringify(fields || {})),
    );
    if (result.error) return result;
    if (result.state) state = result.state;
    const value = JSON.parse(result.data);
    if (route === "/kitchen") value.guest = true;
    return { value };
  },
};
