import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { type Entry, type Note } from "./types";

type Packet = {
  type: string;
  requestId: string;
  viewId: string;
  payload: Reply;
};
type Reply = {
  code?: string;
  guest?: boolean;
  result?: string;
  selection?: Entry;
  locale?: string;
  month?: string;
  features?: string[];
};
type Result = {
  mode?: "on" | "read_only" | "off";
  nameLimited?: boolean;
  restricted?: boolean;
  blocked?: string;
  retryAfter?: number;
  posts: Note[];
  hasMore: boolean;
  nickname?: string;
  pending?: boolean;
  csrf?: string;
  error?: string;
};
export const storeId = (entry: Entry) => entry.source + ":" + entry.book.itemId;
export function key() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function native() {
  return (
    window as Window & {
      ReactNativeWebView?: { postMessage: (raw: string) => void };
    }
  ).ReactNativeWebView;
}
function browserLocale() {
  // Some browsers disable cookie access along with site storage.
  try {
    const saved = document.cookie
      .split("; ")
      .find((item) => item.startsWith(LOCALE_COOKIE + "="))
      ?.split("=")[1];
    if (saved && isLocale(saved)) return saved;
  } catch {
    // Fall back to the browser language.
  }
  const tag = navigator.language.toLowerCase();
  return tag.startsWith("zh") ? "zh-TW" : tag.split("-")[0];
}

const root = "/api/library-notes/v1";
export type Provider = "google" | "apple";
function loginMarker() {
  try {
    return document.cookie.split("; ").find(c => c.startsWith("village-login="))?.split("=")[1] ?? "";
  } catch { return ""; }
}
export class Visit {
  private webDoc = "";
  private generation = "";
  loginError = false;
  get member() { return !!this.csrf; }
  get changed() { return !this.app && this.generation !== loginMarker(); }

  private async browser(action: "providers" | "session" | "login" | "logout", provider?: Provider) {
    const res = await fetch(root + "/auth", {
      method: "POST", cache: "no-store", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, provider, viewId: this.webDoc, generation: this.generation, search: action === "login" ? location.search : undefined }),
      signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(14000)]),
    });
    if (!res.ok) throw Error(res.status === 401 ? "expired" : "failed");
    return res.json();
  }
  async availableProviders(): Promise<Provider[]> {
    const data = await this.browser("providers");
    return (["google", "apple"] as const).filter(p => data.providers.includes(p));
  }
  async authenticate(provider?: Provider) {
    const action = provider ? "login" : "logout";
    if (this.app) {
      const p = await this.ask(action, "authResult", { provider });
      if (p.result === "ok" || p.result === "cancelled") return;
      throw Error("failed");
    }
    const response = await this.browser(action, provider);
    if (!provider) return location.reload();
    const destination = new URL(response.url);
    if (destination.pathname !== "/auth/v1/authorize" ||
        (destination.origin !== "https://wvvtyaxsedpqiscogrwk.supabase.co" &&
        !(location.origin === "http://localhost:3107" && destination.origin === "http://127.0.0.1:56321")))
      throw Error("failed");
    location.assign(destination.href);
  }
  private async browserSession(): Promise<Result> {
    const result: Result = await this.browser("session");
    if (!result.csrf || !Array.isArray(result.posts)) throw Error("expired");
    this.csrf = result.csrf;
    return result;
  }

  private doc = "";
  private refreshAfter = 0;
  markFeedRead() {
    this.refreshAfter = Date.now() + 30_000;
  }
  feedIsFresh() {
    return Date.now() < this.refreshAfter;
  }
  private csrf = "";
  async renewSession() {
    if (!this.member || this.changed) throw Error("expired");
    if (!this.app) {
      this.renewed ??= this.browserSession().then(() => {}).finally(() => { this.renewed = undefined; });
    } else if (this.has("renew")) {
      this.renewed ??= this.ask("renew", "ticket", {})
        .then(async (p) => {
          await this.exchange(p.code);
        })
        .finally(() => {
          this.renewed = undefined;
        });
    } else throw Error("expired");
    await this.renewed;
  }
  async chat(body: object, signal: AbortSignal, retry = true): Promise<Response> {
    if (!this.app || !this.member) throw Error("expired");
    const res = await fetch(root + "/ai", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      credentials: "same-origin",
      signal,
      headers: { "Content-Type": "application/json", ...this.presenceHeaders() },
      body: JSON.stringify(body),
    });
    if (res.status === 401 && retry && this.has("renew") && !signal.aborted) {
      await this.renewSession();
      return this.chat(body, signal, false);
    }
    return res;
  }
  presenceHeaders(): Record<string,string> {
    return this.csrf ? { "x-village-csrf": this.csrf, "x-village-view": this.doc || this.webDoc } : {};
  }
  retryAfter = 0;
  private features = new Set<string>();
  loginRequiresUpdate = false;
  private pending = new Map<
    string,
    { type: string; finish: (reply?: Reply) => void; acknowledge?: () => void }
  >();
  private renewed?: Promise<void>;
  private abort = new AbortController();
  get app() {
    return !!this.doc;
  }
  has(name: string) {
    return this.features.has(name);
  }
  post(action: string, payload: object = {}, requestId = key()) {
    native()?.postMessage(
      JSON.stringify({
        type: "daylight.notes." + action + ".v1",
        viewId: this.doc || undefined,
        requestId,
        payload,
      }),
    );
  }
  ask(action: string, type: string, payload: object, id = key()) {
    if (action === "login" && this.loginRequiresUpdate) return Promise.reject(Error("updateRequired"));
    return new Promise<Reply>((resolve, reject) => {
      // An app that never receives the request must not lock the login UI for five minutes.
      const handshake = action === "login" && (this.has("authAck") || !this.has("social"));
      const timeout = action === "pick" || action === "login" ? 300000 : 8000;
      let timer = window.setTimeout(() => finish(), handshake ? 8000 : timeout);
      const finish = (reply?: Reply) => {
        clearTimeout(timer);
        this.pending.delete(id);
        if (reply) resolve(reply);
        else reject(Error("timeout"));
      };
      const acknowledge = handshake ? () => {
        clearTimeout(timer);
        timer = window.setTimeout(() => finish(), timeout);
      } : undefined;
      this.pending.set(id, { type: "daylight.notes." + type + ".v1", finish, acknowledge });
      try { this.post(action, payload, id); } catch { finish(); }
    });
  }
  private async exchange(code?: string) {
    const r = await fetch(root + "/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, viewId: this.doc }),
      signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(12500)]),
    });
    const result: Result = await r.json();
    if (result.error === "maintenance")
      return { ...result, posts: [], hasMore: false };
    if (!r.ok) throw Error("expired");
    if (!result.csrf) throw Error("expired");
    this.csrf = result.csrf;
    return result;
  }
  connect(
    opening: (nativeApp: boolean, locale?: string) => void,
    ready: (r: Result, locale: string, month?: string) => void,
    fail: () => void,
    event: (action: string, id: string, payload: Reply) => void,
  ) {
    this.abort = new AbortController();
    this.doc = "";
    this.webDoc = "";
    this.csrf = "";
    this.features.clear();
    this.loginRequiresUpdate = false;
    const controller = this.abort;
    let ended = false;
    const id = key();
    const init = () => {
      // The illustrated square is visible before the session finishes connecting.
      if (!ended && !this.doc) this.post("ready", { skeleton: true }, id);
    };
    const timer = window.setInterval(init, 500);
    const stop = () => {
      clearInterval(timer);
      clearTimeout(deadline);
    };
    const failure = () => {
      stop();
      if (!ended) {
        ended = true;
        this.post("failed");
        fail();
      }
    };
    const deadline = window.setTimeout(failure, 16000);
    const receive = async (e: MessageEvent) => {
      if (ended || !native() || e.source || typeof e.data !== "string") return;
      let msg: Packet;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (!msg?.payload || typeof msg.viewId !== "string" || !msg.viewId)
        return;
      const { type, requestId, viewId, payload } = msg;
      if (
        type === "daylight.notes.init.v1" &&
        !this.doc &&
        requestId === id &&
        payload.locale
      ) {
        this.doc = viewId;
        opening(true, payload.locale);
        this.features = new Set(payload.features);
        // Older apps forward the anonymous ticket sentinel but cannot handle login.
        // A modern guest can retry even when a failed restore omits social features.
        this.loginRequiresUpdate = payload.code === "guest" && !this.has("social") && !this.has("authAck");
        clearInterval(timer);
        try {
          const guest = payload.guest === true || payload.code === "guest";
          const session = guest ? await this.run("list", {}) : await this.exchange(payload.code);
          if (ended) return;
          stop();
          ready(session, payload.locale, payload.month);
          this.post("connected");
        } catch {
          failure();
        }
        return;
      }
      if (viewId !== this.doc) return;
      const request = this.pending.get(requestId);
      if (type === "daylight.notes.authPending.v1" && request?.acknowledge) {
        request.acknowledge();
        request.acknowledge = undefined;
      } else if (request?.type === type) request.finish(payload);
      else if (/^daylight\.notes\.(resume|pause|back)\.v1$/.test(type))
        event(type.split(".")[2], requestId, payload);
    };
    window.addEventListener("message", receive);
    window.addEventListener("village-loaded", init);
    queueMicrotask(() => {
      if (ended) return;
      if (native()) {
        opening(true);
        init();
      } else {
        clearInterval(timer);
        const locale = browserLocale();
        opening(false, locale);
        this.generation = loginMarker();
        this.loginError = location.hash === "#login-failed";
        if (this.loginError) history.replaceState(history.state, "", location.pathname + location.search);
        const first = async () => {
          if (this.generation) {
            this.webDoc = crypto.randomUUID();
            try { return await this.browserSession(); }
            catch {
              if (ended) throw Error("expired");
              this.loginError = true;
              this.generation = loginMarker();
            }
          }
          return this.run("list", {});
        };
        first()
          .then((r) => {
            if (!ended) {
              stop();
              ready(r, locale);
            }
          })
          .catch(failure);
      }
    });
    return () => {
      ended = true;
      stop();
      controller.abort();
      for (const req of this.pending.values()) req.finish();
      window.removeEventListener("message", receive);
      window.removeEventListener("village-loaded", init);
    };
  }
  async run(
    action: string,
    data: Record<string, unknown>,
    retry = true,
  ): Promise<Result> {
    if (this.member && this.changed) throw Error("expired");
    if (!this.member && action !== "list") throw Error("forbidden");
    const before = data.before as { time: string; id: string } | undefined;
    const query =
      !this.member && before
        ? "?" + new URLSearchParams({ before: before.time, id: before.id })
        : "";
    const r = await fetch(root + "/posts" + query, {
      cache: this.member || query ? "no-store" : "default",
      credentials: this.member ? "same-origin" : "omit",
      signal: AbortSignal.any([
        this.abort.signal,
        AbortSignal.timeout(action === "publish" ? 15000 : 8000),
      ]),
      ...(this.member
        ? {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-village-view": this.doc || this.webDoc,
              "x-village-csrf": this.csrf,
            },
            body: JSON.stringify({ action, data }),
          }
        : {}),
    });
    if (this.member && r.status === 401 && retry && (!this.app || this.has("renew"))) {
      await this.renewSession();
      return this.run(action, data, false);
    }
    const result: Result = await r.json();
    if (!this.member && result.error === "maintenance")
      return { ...result, posts: [], hasMore: false };
    this.retryAfter = result.retryAfter ?? 0;
    if (!r.ok)
      throw Error(r.status === 401 ? "expired" : result.error || "failed");
    return result;
  }
}
