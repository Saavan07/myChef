declare global {
  interface Window {
    __APP_CONFIG__?: { backendUrl?: string; disableOffline?: boolean };
    __CHEF_DEMO__?: {
      assets: Record<string, string>;
      request: (
        path: string,
        method: string,
        body: unknown,
      ) => { error?: string; status?: number; value?: unknown };
    };
  }
}
export const demo = window.__CHEF_DEMO__;
export const asset = (path: string) => demo?.assets[path] ?? path;
export const food = (image: string) => asset("/food/" + image + ".webp");
export const base = (
  window.__APP_CONFIG__?.backendUrl || location.origin
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function api<T = unknown>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  if (demo) {
    const result = demo.request(path, method, body);
    if (result.error) throw new ApiError(result.error, result.status ?? 400);
    return result.value as T;
  }
  const binary = body instanceof Blob;
  const headers: Record<string, string> = { "X-MyChef-Request": "1" };
  if (body !== undefined)
    headers["Content-Type"] = binary ? body.type : "application/json";
  let response: Response;
  try {
    response = await fetch(base + path, {
      method,
      credentials: "include",
      headers,
      body: binary
        ? body
        : body === undefined
          ? undefined
          : JSON.stringify(body),
      signal: AbortSignal.timeout(35000),
    });
  } catch {
    throw new ApiError(
      "Connection interrupted. Reconnect and refresh to see what was saved.",
      0,
    );
  }
  if (!response.ok) {
    if (response.status === 401 && path.startsWith("/users/"))
      window.dispatchEvent(new Event("session-ended"));
    const data = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status === 413
        ? "The file is too large. Choose a photo under 5 MB."
        : data.detail || "Couldn't complete that request.",
      response.status,
    );
  }
  return response.json() as Promise<T>;
}
