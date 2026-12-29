"use client";
import type { ProviderLogos } from "./provider-logos";
import { loadShop, VillageShop } from "./village-shop";
import { BookLoading, useBookLoading } from "@/components/daylight-book";
import { PillButton, PillLink } from "@/components/pill-button";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import { WebPicker } from "./web-picker";
import { AppStoreQr } from "@/components/app-store-qr";
import { appStoreUrl } from "@/config/site";
import { DaylightLinks } from "@/components/daylight-links";
import "@/app/[locale]/(site)/(pages)/app/library/library.css";
import "./village.css";
import { rememberTab, restoreTab } from "./cafe/seat";
import { Cafe } from "./cafe/cafe";
import { labels } from "./cafe/labels";
import { Chat } from "./cafe/chat";
import "./cafe/cafe.css";
import { PublicChat } from "./cafe/public-chat";
import "./cafe/public-chat.css";
import { useVillagePresence } from "./use-village-presence";
import { VillageMonitor } from "./village-monitor";
import { FeedCard } from "./feed-card";
import { Rules, PostMenu, Contact } from "./safety";
import { Visit, key, storeId, type Provider } from "./visit";
import { translate, message, type Word, type Locale } from "./copy";
import { initialLanguage, VillageLanguage } from "./village-language";
import { ReadingDesk, useRooms } from "./sky/rooms";
import { GuestWindows } from "./sky/guest-windows";
import { cafeEntry, cafeUrl, shelf, type CafeStart } from "./sky/shelf";
import { VillageSky, useVillageSky } from "./sky/village-sky";
import { size, clean, validText } from "./validation";
import { type Entry, type Note } from "./types";
import { allowLibrarySave } from "./book-settings";
import { appleCountry, productUrl, useLocalEditions } from "./book-store";
import {
  VillageBookPreview,
  VillageCover,
  type LibraryAction,
  type Preview,
  type PreviewLabels,
} from "./book-preview";

type Editor = {
  entry: Entry;
  note?: Note;
  reason: string;
  nickname: string;
  key: string;
  pending?: boolean;
  direct?: boolean;
};
function suggest(label: string) {
  return label + String(100 + Math.floor(Math.random() * 900));
}
const providers = ["google", "apple"] as const;

type Props = { previewLabels: PreviewLabels; providerLogos: ProviderLogos };

export default function Village(props: Props) {
  return (
    <Suspense
      fallback={
        <main className="library-root village-page village-reader" data-square aria-label="Village" aria-busy>
          <VillageSky locale="en" square compact initial inert />
          <BookLoading fullscreen />
        </main>
      }
    >
      <VillageRoute {...props} />
    </Suspense>
  );
}

// Shared book links can change without a full navigation. Reset the selected
// room for a new URL while keeping the static opening scene for first paint.
function VillageRoute(props: Props) {
  const query = useSearchParams();
  const page = Number(query.get("page"));
  const cafe =
    query.get("room") === "cafe"
      ? {
          book: cafeEntry(query.get("store") ?? undefined, query.get("book") ?? undefined),
          page: Number.isSafeInteger(page) && page > 0 ? page - 1 : 0,
        }
      : undefined;

  return <VillageContent key={query.toString()} {...props} cafe={cafe} />;
}

function VillageContent({ previewLabels, providerLogos, cafe }: Props & { cafe?: CafeStart }) {
  const sky = useVillageSky();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [shop, setShop] = useState<ReturnType<typeof loadShop>>();
  const shopOrigin = useRef(0);
  function openShop() {
    shopOrigin.current = window.scrollY;
    setShop(loadShop(locale));
    window.scrollTo(0, 0);
  }
  function closeShop() {
    setShop(undefined);
    requestAnimationFrame(() => {
      window.scrollTo(0, shopOrigin.current);
      document.querySelector<HTMLButtonElement>(".room-shop")?.focus({ preventScroll: true });
    });
  }
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  function closePreview() {
    returnFocus.current = preview?.trigger ?? null;
    setPreview(null);
  }
  // A WebView back event can arrive before React removes inert from the feed.
  useEffect(() => {
    if (!preview) {
      returnFocus.current?.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  }, [preview]);
  const [visit] = useState(() => new Visit());
  const [locale, setLocale] = useState<Locale>("en");
  const [surface, setSurface] = useState<"web" | "app" | "connecting">();
  const [fetching, setFetching] = useState<"append" | "replace">();
  const t = translate(locale);
  const details = { label: previewLabels[locale].detail, open: setPreview };
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState<"waiting" | "ready" | "offline">("waiting");
  const [mode, setMode] = useState<"on" | "read_only" | "off">("on");
  const [restricted, setRestricted] = useState(false);
  const [nameLimited, setNameLimited] = useState(false);
  const locked = mode !== "on" || restricted;
  function policy(r: { mode?: "on" | "read_only" | "off"; restricted?: boolean; nameLimited?: boolean }) {
    setMode(r.mode ?? "on");
    setRestricted(!!r.restricted);
    setNameLimited(!!r.nameLimited);
  }
  const queuedBook = useRef<Entry | undefined>(undefined);
  const [agreed, setAgreed] = useState(false);
  const [profile, setProfile] = useState("");
  const [rename, setRename] = useState<string>();
  const [posts, setPosts] = useState<Note[]>([]);
  const [scope, setScope] = useState<"feed" | "mine" | "bookmarks" | "hidden">("feed");
  const [more, setMore] = useState(false);
  const [saved, setSaved] = useState<Record<string, { id: string; result: string }>>({});
  const [editor, setEditor] = useState<Editor>();
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<Word>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const revision = useRef(0);
  const refreshing = useRef(false);
  const refreshAtTop = useRef(false);
  const reactions = useRef(new Map<string, Promise<void>>());
  const [pendingReactions, setPendingReactions] = useState<Set<string>>(() => new Set());
  const scroll = useRef(0);
  const app = status === "ready" && visit.app;
  const member = status === "ready" && visit.member;
  const web = surface === "web" && status === "ready";
  const [picking, setPicking] = useState(false);
  const [webProviders, setWebProviders] = useState<Provider[]>();
  const [showLogin, setShowLogin] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);
  useEffect(() => {
    if (!web || !showLogin || member) return;
    let active = true;
    visit.availableProviders().then(
      items => { if (active) setWebProviders(items); },
      () => { if (active) setWebProviders([]); },
    );
    return () => { active = false; };
  }, [web, showLogin, member, visit]);

  function authenticate(provider?: Provider) {
    return perform(async () => {
      setLoginFailed(false);
      try {
        await visit.authenticate(provider);
      } catch (error) {
        if (!provider) throw error;
        setLoginFailed(true);
      }
    });
  }
  const editions = useLocalEditions(app && member, posts, preview?.entry);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  function handleFailure(e: unknown) {
    const code = message(e);
    if (code === "maintenance") {
      setMode("off");
      setPosts([]);
      setMore(false);
      if (editor) exit();
    }
    if (code === "readOnly") setMode("read_only");
    if (code === "restricted") setRestricted(true);
    setNotice(code);
  }
  async function perform(work: () => Promise<void>) {
    if (lock.current) return;
    revision.current++;
    lock.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      await work();
    } catch (e) {
      handleFailure(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function list(next: typeof scope, append = false) {
    if (append && !more) return;
    if (!append) refreshAtTop.current = false;
    setFetching(append ? "append" : "replace");
    try {
      // A replacement list must include any reactions sent before the tab changed.
      if (!append && next !== "mine" && reactions.current.size) await Promise.all(reactions.current.values());
      const last = posts.at(-1);
      const r = await visit.run("list", {
        scope: next,
        before: append && last ? { time: last.createdAt, id: last.id } : undefined,
      });
      if (!append) visit.markFeedRead();
      setPosts((old) => {
        if (!append) return r.posts;
        const seen = new Set(old.map((row) => row.id));
        return [...old, ...r.posts.filter((row) => !seen.has(row.id))];
      });
      setMore(r.hasMore);
      policy(r);
      setProfile(r.nickname ?? "");
      setScope(next);
      setRename(undefined);
    } finally {
      setFetching(undefined);
    }
  }
  async function open(entry: Entry, existing?: Note, direct = false) {
    const edition = storeId(entry);
    const r = existing
      ? undefined
      : await visit.run("lookup", {
          source: entry.source,
          itemId: entry.book.itemId,
        });
    const note = existing ?? r?.posts[0];
    const name = r?.nickname ?? profile;
    if (r) setProfile(name);
    if (note?.moderated) throw Error("moderated");
    if (visit.has("editing")) visit.post("editing", { open: true, edition, postId: note?.id });
    if (note && !existing) setNotice("duplicate");
    scroll.current = window.scrollY;
    window.scrollTo(0, 0);
    setConsent(false);
    setEditor({
      entry: note?.entry ?? entry,
      note,
      direct,
      nickname: name || suggest(t("reader")),
      reason: note?.reason ?? "",
      key: key(),
    });
  }
  function merge(row: Note) {
    if (scope === "hidden") return;
    if (scope === "bookmarks" && !row.bookmarked) {
      setPosts((old) => old.filter((p) => p.id !== row.id));
      return;
    }
    setPosts((old) =>
      old.some((p) => p.id === row.id) ? old.map((p) => (p.id === row.id ? row : p)) : [row, ...old],
    );
  }
  function exit(direct?: boolean) {
    setEditor(undefined);
    setConsent(false);
    if (visit.has("editing")) visit.post("editing", { open: false });
    requestAnimationFrame(() => window.scrollTo(0, scroll.current));
    if (direct) visit.post("close");
  }
  function cancel() {
    setNotice(undefined);
    exit(editor?.direct);
  }
  function update(patch: Partial<Pick<Editor, "nickname" | "reason">>) {
    if (!editor || editor.pending || lock.current) return;
    setEditor({ ...editor, ...patch, key: key() });
    setNotice(undefined);
  }
  function finish(row: Note) {
    merge(row);
    setProfile(row.nickname);
    if (!editor?.note) scroll.current = 0;
    exit();
  }
  async function submit() {
    if (!editor) return;
    const { note, entry } = editor;
    const action = note ? "edit" : "publish";
    if (editor.pending) {
      const response = await visit.run("status", {
        operation: action,
        key: editor.key,
      });
      if (!response.pending) {
        finish(response.posts[0]);
        return;
      }
      setEditor({ ...editor, pending: false });
      return;
    }
    try {
      const result = await visit.run(action, {
        key: editor.key,
        reason: clean(editor.reason),
        ...(note
          ? { version: note.version, id: note.id }
          : {
              entry: {
                source: entry.source,
                book: { itemId: entry.book.itemId, link: entry.book.link },
              },
              locale,
              consent,
              consentVersion: 1,
              nickname: clean(editor.nickname),
            }),
      });
      finish(result.posts[0]);
    } catch (e) {
      if (message(e) === "failed") {
        setEditor({ ...editor, pending: true });
        throw Error("uncertain");
      }
      throw e;
    }
  }
  function reactTo(note: Note, action: "heart" | "bookmark") {
    const id = action + ":" + note.id;
    const pending = reactions.current;
    if (lock.current || pending.has(id)) return;
    revision.current++;
    if (notice === "failed" || notice === "limited") setNotice(undefined);
    const request = updateReaction(note, action).finally(() => {
      pending.delete(id);
      setPendingReactions(new Set(pending.keys()));
    });
    pending.set(id, request);
    setPendingReactions(new Set(pending.keys()));
  }

  async function updateReaction(note: Note, action: "heart" | "bookmark") {
    // Only patch this action's fields. The other reaction may finish first,
    // or the reader may have hidden the post while a request was in flight.
    function patch(fields: Partial<Pick<Note, "liked" | "likes" | "bookmarked">>) {
      setPosts((rows) => rows.map((row) => (row.id === note.id ? { ...row, ...fields } : row)));
    }
    function remove() {
      setPosts((rows) => rows.filter((row) => row.id !== note.id));
    }
    const { id, liked, likes, bookmarked } = note;
    try {
      if (action === "heart") {
        patch({ liked: !liked, likes: likes + (liked ? -1 : 1) });
        const result = await visit.run("heart", { id, liked: !liked, key: key() });
        const updated = result.posts[0];
        patch({ liked: updated.liked, likes: updated.likes });
      } else {
        patch({ bookmarked: !bookmarked });
        await visit.run("bookmark", { id, bookmarked: !bookmarked });
        if (scope === "bookmarks" && bookmarked) remove();
      }
    } catch (e) {
      if (message(e) === "missing") remove();
      else patch(action === "heart" ? { liked, likes } : { bookmarked });
      handleFailure(e);
    }
  }

  async function add(entry: Entry) {
    const id = key(),
      edition = storeId(entry);
    const { result } = await visit.ask("save", "saved", entry, id);
    setSaved((old) => ({
      ...old,
      [edition]: { id, result: result ?? "failed" },
    }));
    if (result !== "added" && result !== "exists") throw Error("failed");
  }

  function libraryEntry(entry: Entry): Entry | undefined {
    if (!app || !allowLibrarySave || !member || editor) return;
    if (entry.source === "yes24") return entry;
    const edition = editions?.get(entry.book.itemId);
    const link = productUrl(entry, true, edition);
    if (!link) return;
    // The native library opens the saved link directly, without another storefront check.
    if (edition?.country === appleCountry(entry)) return entry;
    return { ...entry, book: { ...entry.book, link } };
  }

  function handleLibraryAction(entry: Entry) {
    const selection = libraryEntry(entry);
    if (!selection) return;
    const save = saved[storeId(entry)];
    if (save?.result === "added" || save?.result === "exists") {
      if (entry.source === "yes24" && visit.has("reveal")) {
        if (preview) closePreview();
        visit.post("reveal", { requestId: save.id });
      }
      return;
    }
    void perform(() => add(selection));
  }

  function libraryAction(
    { entry, mine }: { entry: Entry; mine?: boolean },
    inPreview = false,
  ): LibraryAction | null {
    if (mine || !libraryEntry(entry)) return null;
    const save = saved[storeId(entry)];
    const done = save?.result === "added" || save?.result === "exists";
    // Apple Books: show this edition here; the native tab switch cannot confirm it opened.
    const opensPreview = done && entry.source === "apple-books" && !inPreview;
    const reveal = opensPreview || (done && entry.source === "yes24" && visit.has("reveal"));
    const confirmation = done ? t(save.result === "added" ? "added" : "exists") : undefined;
    const label = reveal ? t("reveal") : (confirmation ?? t(save ? "retry" : "add"));
    return {
      label,
      title: !save && month ? label + " · " + month : label,
      opensPreview,
      confirmation: reveal ? confirmation : undefined,
      disabled: busy || (done && !reveal),
    };
  }

  // A retained WebView already owns the list and scroll position. Never
  // persist reader data across visits or replace a page under the reader.
  async function refresh() {
    const idle = () =>
      !lock.current &&
      !reactions.current.size &&
      !document.hidden &&
      !document.querySelector("main[inert], textarea, input:focus, details[open], dialog[open]");
    if (
      status !== "ready" ||
      editor ||
      preview ||
      rename !== undefined ||
      mode === "off" ||
      refreshing.current ||
      !idle() ||
      visit.feedIsFresh()
    )
      return;
    if (window.scrollY > 0) {
      refreshAtTop.current = true;
      return;
    }
    const start = revision.current;
    refreshing.current = true;
    try {
      const result = await visit.run("list", { scope });
      if (revision.current !== start || !idle()) return;
      if (window.scrollY > 0) {
        refreshAtTop.current = true;
        return;
      }
      visit.markFeedRead();
      setPosts(result.posts);
      setMore(result.hasMore);
      policy(result);
      setProfile(result.nickname ?? "");
    } catch (error) {
      // A transient network failure should leave the retained feed usable.
      if (
        revision.current === start &&
        error instanceof Error &&
        ["maintenance", "restricted", "expired"].includes(error.message)
      ) {
        if (error.message === "expired") {
          setPosts([]);
          setStatus("offline");
        } else handleFailure(error);
      }
    } finally {
      refreshing.current = false;
    }
  }
  const onVisible = useEffectEvent(() => {
    if (document.hidden) return;
    if (web && visit.changed && !editor) return location.reload();
    void refresh();
  });
  const onScroll = useEffectEvent(() => {
    if (refreshAtTop.current && window.scrollY <= 0) {
      refreshAtTop.current = false;
      void refresh();
    }
  });
  useEffect(() => {
    const visible = () => onVisible();
    const scroll = () => onScroll();
    window.addEventListener("pageshow", visible);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("pageshow", visible);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);

  // Auto-load on approach, keeping the manual control for short feeds,
  // keyboard users and retries. Never chain requests on initial layout.
  const appendNext = useEffectEvent(() => {
    if (
      more &&
      !fetching &&
      !lock.current &&
      !refreshing.current &&
      !preview &&
      !editor &&
      !notice &&
      !document.hidden
    )
      void perform(() => list(scope, true));
  });
  useEffect(() => {
    const button = moreButton.current;
    if (!button || !("IntersectionObserver" in window)) return;
    let approached = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) approached = true;
        else if (approached && window.scrollY > 0) {
          approached = false;
          appendNext();
        }
      },
      { rootMargin: "0px 0px 180px" },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [more, fetching, scope, editor, status, mode, shop]);

  const tabQuery = useSearchParams().get("tab");
  const allowRestore = !cafe?.book;
  const startInCafe = allowRestore && !!cafe && tabQuery === "cafe";
  const [section, setSection] = useState<"reviews" | "cafe" | "ai">(startInCafe ? "cafe" : "reviews");
  const [chatOpened, setChatOpened] = useState(false);
  const [paused, setPaused] = useState(false);
  const ct = labels(locale);
  const nativeEvent = useEffectEvent(
    (event: string, id: string, p: { selection?: Entry; month?: string; loginRequired?: boolean }) => {
      if (event === "pause" || event === "resume") setPaused(event === "pause");
      if (event === "resume" && (p.selection || p.loginRequired)) setSection("reviews");
      if (event === "resume") {
        if (p.month) setMonth(p.month);
        if (shop && (p.selection || p.loginRequired)) {
          setPreview(null);
          setShop(undefined);
        }
        if (!p.selection) void refresh();
        if (!member && (p.loginRequired || p.selection)) setShowLogin(true);
        if (member && p.selection && !locked && !nameLimited) {
          setPreview(null);
          if (!profile) queuedBook.current = p.selection;
          else void perform(() => open(p.selection!, undefined, true));
        }
      }
      if (event === "back") {
        if (preview) {
          closePreview();
          visit.post("backResult", { result: "handled" }, id);
          return;
        }
        if (shop) {
          closeShop();
          visit.post("backResult", { result: "handled" }, id);
          return;
        }
        if (!editor && section !== "reviews") {
          const dialog = document.querySelector<HTMLDialogElement>(".bc dialog[open]");
          if (dialog) dialog.close();
          else setSection("reviews");
          visit.post("backResult", { result: "handled" }, id);
          return;
        }
        const handled = !!editor;
        visit.post("backResult", { result: handled ? "handled" : "close" }, id);
        if (handled && !lock.current) cancel();
      }
    },
  );
  useEffect(() => {
    return visit.connect(
      (native, lang) => {
        setSurface(native ? (lang ? "app" : "connecting") : "web");
        if (lang) setLocale(initialLanguage(native, lang));
      },
      (result, lang, month) => {
        visit.markFeedRead();
        policy(result);
        setScope("feed");
        setPosts(result.posts);
        setProfile(result.nickname ?? "");
        setMore(result.hasMore);
        if (visit.loginError) {
          setLoginFailed(true);
          setShowLogin(true);
        }
        // Restore the tab after hydration, while the opening screen is still up.
        if (allowRestore) setSection(restoreTab(startInCafe) ? "cafe" : "reviews");
        setStatus("ready");
        setLocale(initialLanguage(visit.app, lang));
        setMonth(month ?? "");
      },
      () => setStatus("offline"),
      (event, id, p) => nativeEvent(event, id, p),
    );
  }, [visit, allowRestore, startInCafe]);
  const validReason = !!editor && validText(clean(editor.reason));
  const valid = validReason && validText(clean(editor.nickname), true);
  const canSubmit =
    member && !busy && (editor?.pending || (valid && !locked && !nameLimited && (!!profile || consent)));
  const name = rename === undefined ? "" : clean(rename);
  const naming = member && !locked && !nameLimited && !editor && (!profile || rename !== undefined);
  const nameValid = validText(name, true);
  const nameLength = size(name);
  const nameRejected = naming && (notice === "invalid" || notice === "nicknameTaken");
  const nameUnavailable = nameRejected || (!nameValid && nameLength >= 2 && nameLength <= 10);
  function changeName(value?: string) {
    if (nameRejected) setNotice(undefined);
    setRename(value);
  }
  const embedded = surface === "app" || surface === "connecting";
  const waiting = status === "waiting";
  const showBookLoading = useBookLoading(waiting);
  const rooms = useRooms({
    available: !editor && mode !== "off" && (status === "ready" || (waiting && (embedded || !!cafe))),
    embedded,
    wide: sky,
    locale,
    monitor: false,
    cafe,
    onOpenLibrary: openShop,
  });
  const square = rooms.room === "square" || (waiting && !embedded && !cafe);
  const community = rooms.room === "cafe";
  const tab = section === "ai" && !app ? "reviews" : section;
  const showPosts = community && tab === "reviews";
  const [feedNow, setFeedNow] = useState(Date.now);
  useEffect(() => {
    if (!showPosts) return;
    let timer: number;
    function syncDay() {
      window.clearTimeout(timer);
      const now = Date.now();
      setFeedNow(now);
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      timer = window.setTimeout(syncDay, midnight - now);
    }
    syncDay();
    document.addEventListener("visibilitychange", syncDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", syncDay);
    };
  }, [showPosts]);
  useEffect(() => {
    if (status === "ready" && !editor && !shop) rememberTab(community && tab === "cafe");
  }, [status, editor, shop, community, tab]);
  const presence = useVillagePresence(
    visit,
    status === "ready" && mode !== "off",
    profile,
    community && tab === "cafe" && !shop,
    paused,
  );
  const communityTools = community && !waiting && !editor && (
    <>
      <div className="bc">
        <div className="bc-tabs" role="group" aria-label={shelf[locale].cafe}>
          {(["reviews", "cafe", "ai"] as const).map((item) =>
            item === "ai" && !app ? null : (
              <PillButton
                leadingIcon={false}
                key={item}
                aria-pressed={tab === item}
                disabled={busy}
                onClick={() => {
                  setPicking(false);
                  if (item === "ai") setChatOpened(true);
                  setSection(item);
                }}
              >
                {ct(item)}
              </PillButton>
            ),
          )}
        </div>
        {tab === "cafe" && (
          <Cafe
            locale={locale}
            {...presence}
            profile={member ? profile : ""}
            locked={locked || nameLimited}
          />
        )}
        {tab === "cafe" && mode !== "off" && (
          <PublicChat
            key={member ? "reader:" + profile : "visitor"}
            locale={locale}
            visit={visit}
            room={presence.room}
            pose={presence.activity.pose}
            paused={paused}
            share={presence.share}
            profile={member ? profile : ""}
            locked={locked || nameLimited}
            onBlocked={() => void perform(() => list(scope))}
            signIn={() => {
              setSection("reviews");
              if (!member) setShowLogin(true);
              window.scrollTo({ top: 0 });
            }}
          />
        )}
        {app && member && profile && !locked && !nameLimited && chatOpened && (
          <div hidden={tab !== "ai"}>
            <Chat key={profile} visit={visit} locale={locale} preview={setPreview} />
          </div>
        )}
        {tab === "ai" && app && (!member || !profile) && !locked && !nameLimited && (
          <div className="bc-line">
            <span className="bc-note">{ct("login")}</span>
            <PillButton
              leadingIcon={false}
              onClick={() => {
                setSection("reviews");
                if (!member) setShowLogin(true);
              }}
            >
              {t(member ? "nick" : "login")} ›
            </PillButton>
          </div>
        )}
      </div>
    </>
  );
  const reviews = member
    ? posts
    : posts.filter((post) => !post.moderated && post.entry?.book?.title && post.reason?.trim());
  const displayedPosts = fetching === "replace" || !showPosts ? [] : rooms.visible(reviews, scope !== "feed");
  const canWrite = member && !!profile && !naming && !locked && !nameLimited;
  const languagePicker = status === "ready" && (
    <VillageLanguage inline={sky} locale={locale} label={t("language")} visit={visit} onChange={setLocale} />
  );
  // Even when session restore fails, the native login handler checks the
  // previous account before starting an explicitly selected provider.
  const social = visit.has("social");
  const updateRequired = app && visit.loginRequiresUpdate;
  const loginExpanded = showLogin || updateRequired;
  const updateHint = updateRequired ? "village-login-update" : undefined;
  const options = app ? providers : webProviders;
  const reviewLogin = web && !member && showPosts && !locked;
  const account = (web || (app && (!member || social))) && (
    <div className="village-account flex flex-wrap items-center justify-end gap-2">
      {member ? (
        <PillButton disabled={busy} onClick={() => authenticate()}>
          {t("logout")}
        </PillButton>
      ) : (
        <>
          <PillButton
            className={reviewLogin ? "room-write" : undefined}
            disabled={busy || updateRequired}
            aria-describedby={updateHint}
            aria-expanded={loginExpanded}
            onClick={() => {
              setWebProviders(undefined);
              setLoginFailed(false);
              setShowLogin(!showLogin);
            }}
          >
            {reviewLogin ? shelf[locale].signInToReview : t("login")}
          </PillButton>
          {updateRequired ? (
            <p id={updateHint} role="status" className="w-full text-center text-base text-balance break-keep">
              {t("loginUpdate")}
            </p>
          ) : showLogin && (loginFailed || options?.length === 0) && (
            <p role="status" className="text-sm">
              {t(app ? "loginRecovery" : "loginFail")}{" "}
              <PillButton disabled={busy} onClick={() => window.location.reload()}>
                {t("retry")}
              </PillButton>
            </p>
          )}
          {showLogin && !options && <p role="status">{t("loadingProviders")}</p>}
          {loginExpanded && !!options?.length && (
            <div className="village-provider-row flex flex-wrap justify-end gap-2">
              {options.map((provider) => (
                <PillButton
                  key={provider}
                  data-provider={provider}
                  disabled={busy || updateRequired}
                  aria-describedby={updateHint}
                  onClick={() => authenticate(provider)}
                  leadingIcon={
                    <Image
                      src={providerLogos[provider]}
                      alt=""
                      width={22}
                      height={22}
                      unoptimized
                      loading="eager"
                      decoding="sync"
                      className="village-provider-logo"
                    />
                  }
                >
                  <span>{t(provider)}</span>
                </PillButton>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
  const identity = member && profile && mode !== "off" && (
    <div className="village-identity">
      <span dir="auto">{profile}</span>
      {!sky && !square && languagePicker}
      {!locked && !nameLimited && (
        <button
          disabled={busy || naming}
          onClick={() => {
            revision.current++;
            setSection("reviews");
            changeName(profile);
            window.scrollTo(0, 0);
          }}
        >
          {t("rename")}
        </button>
      )}
      {account}
    </div>
  );
  const compactGuest = !sky && community && !identity;
  const scene = (
    <VillageSky
      locale={locale}
      rooms={rooms}
      square={square}
      compact={!sky}
      initial={!surface}
      inert={waiting || !!preview}
      languagePicker={sky || square || compactGuest ? languagePicker : undefined}
      account={compactGuest && !reviewLogin ? account : undefined}
    />
  );
  const bookPreview = preview && (
    <VillageBookPreview
      key={storeId(preview.entry)}
      entry={preview.entry}
      app={app}
      edition={editions?.get(preview.entry.book.itemId)}
      locale={locale}
      labels={previewLabels[locale]}
      action={libraryAction(preview, true)}
      onLibraryAction={() => handleLibraryAction(preview.entry)}
      onClose={closePreview}
    />
  );
  if (shop && app) {
    return (
      <>
        <VillageShop
          key={locale}
          data={shop}
          locale={locale}
          languagePicker={
            <VillageLanguage
              inline={false}
              locale={locale}
              label={t("language")}
              visit={visit}
              onChange={next => {
                setLocale(next);
                setShop(loadShop(next));
                window.scrollTo(0, 0);
              }}
            />
          }
          retry={() => setShop(loadShop(locale))}
          close={closeShop}
          previewOpen={!!preview}
          preview={setPreview}
        />
        {bookPreview}
      </>
    );
  }
  return (
    <>
      {showBookLoading && <BookLoading fullscreen phase={waiting ? "content" : "layout"} label={t(showPosts ? "loadingReviews" : "loading")} />}
      {sky && scene}
      <main
        data-sky={sky || undefined}
        data-square={square || undefined}
        data-room={rooms.room}
        data-compact={!sky && !square && !editor ? "village" : undefined}
        id="village-main"
        tabIndex={-1}
        inert={!!preview}
        className={["library-root", "village-page", editor ? "village-composing" : "village-reader"].join(
          " ",
        )}
        aria-busy={waiting || !!fetching}
        data-locale={locale}
        data-surface={surface}
        aria-label="Village"
      >
        {!surface && square && !sky && <div className="village-site-links" aria-hidden="true" />}
        {surface === "web" && (
          <div className="village-site-links" role="navigation" aria-label="Daylight">
            <DaylightLinks locale={locale} active="village" />
          </div>
        )}
        {process.env.NODE_ENV === "development" && web && location.origin === "http://localhost:3000" && (
          <VillageMonitor refresh={async () => {
            if (editor || busy || scope !== "feed") return true;
            try {
              const result = await visit.run("list", { scope });
              setPosts(result.posts);
              setMore(result.hasMore);
              return true;
            } catch { return false; }
          }} />
        )}
        {!sky && square && scene}
        {editor ? (
          <div className="village-editor-bar">
            {profile && <span dir="auto">{profile}</span>}
            {!sky && languagePicker}
            <button type="button" aria-label={t("close")} disabled={busy} onClick={cancel}>
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 5 19 19M19 5 5 19"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        ) : (
          !square && (
            <>
              {identity}
              {!reviewLogin && !compactGuest && !identity && (!sky || account) && (
                <div className="village-account-bar">
                  {!sky && languagePicker}
                  {account}
                </div>
              )}
              {!sky && scene}
            </>
          )
        )}
        {mode === "off" ? (
          <section className="library-chart-sheet">
            <h2>{t("maintenance")}</h2>
            <div className="village-actions">
              <button disabled={busy} onClick={() => perform(() => list("feed"))}>
                {t("retry")}
              </button>
              {app && <button onClick={() => visit.post("close")}>{t("library")}</button>}
            </div>
            <Contact visit={visit} t={t} />
          </section>
        ) : status === "offline" ? (
          <button onClick={() => location.reload()}>{t("retry")}</button>
        ) : status === "waiting" ? null : (
          <>
            {square && (
              <>
                <div className="guest-entry">
                  <h1 id="village-room" className="sr-only">
                    {shelf[locale].square}
                  </h1>
                  <p className="village-intro">{t("villageIntro")}</p>
                  <PillLink href={cafeUrl(locale, false)} prefetch={false}>
                    {shelf[locale].enter[1]} <span aria-hidden="true">→</span>
                  </PillLink>
                  {identity || account}
                </div>
                <GuestWindows key={locale} locale={locale} shop={rooms.shop} posts={reviews} />
              </>
            )}
            {community && (
              <ReadingDesk
                tools={communityTools}
                hideReviews={!showPosts}
                state={rooms}
                locale={locale}
                reviewsPending={!!fetching}
                posts={fetching === "replace" ? [] : reviews}
                scope={scope}
                disabled={busy}
                write={canWrite ? (entry) => perform(() => open(entry)) : undefined}
                picker={
                  canWrite
                    ? {
                        label: web ? shelf[locale].review : t("recommend"),
                        expanded: web ? picking : undefined,
                        toggle: web ? () => setPicking(!picking) : () =>
                          perform(async () => {
                            const response = await visit.ask("pick", "picked", {});
                            if (response.result === "selected" && response.selection)
                              await open(response.selection);
                          }),
                      }
                    : undefined
                }
                reviewAccess={reviewLogin ? account : undefined}
              />
            )}
            {web && picking && canWrite && showPosts && !rooms.book && (
              <WebPicker
                locale={locale}
                disabled={busy}
                close={() => setPicking(false)}
                choose={entry => perform(async () => {
                  await open(entry);
                  setPicking(false);
                })}
              />
            )}
            {naming && showPosts && (
              <section className="village-naming">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!nameValid || nameRejected || (!profile && !agreed)) return;
                    void perform(async () => {
                      const result = await visit.run(
                        "rename",
                        profile
                          ? { nickname: name }
                          : { nickname: name, create: true, consent: agreed, consentVersion: 1 },
                      );
                      if (!result.nickname) throw Error("failed");
                      const savedName = result.nickname;
                      setProfile(savedName);
                      setPosts((old) => old.map((n) => (n.mine ? { ...n, nickname: savedName } : n)));
                      setRename(undefined);
                      setAgreed(false);
                      const entry = queuedBook.current;
                      queuedBook.current = undefined;
                      if (entry) await open(entry, undefined, true);
                    });
                  }}
                >
                  <div className="library-chart-sheet village-name-paper">
                    <h2>
                      <span className="library-marker">{t(profile ? "rename" : "welcomeName")}</span>
                    </h2>
                    <label
                      htmlFor="village-name"
                      aria-live="polite"
                      data-error={nameUnavailable || nameLength > 10}
                    >
                      {t(
                        notice === "nicknameTaken"
                          ? "nicknameTaken"
                          : nameUnavailable
                            ? "nameUnavailable"
                            : "nameHint",
                      )}
                    </label>
                    <div className="village-name-rules">
                      <div className="village-name-line">
                        <input
                          id="village-name"
                          placeholder={t("namePlaceholder")}
                          disabled={busy}
                          autoComplete="off"
                          maxLength={96}
                          value={rename ?? ""}
                          aria-invalid={nameRejected || (!!name && !nameValid)}
                          onChange={(e) => changeName(e.target.value)}
                        />
                        {!profile && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => changeName(suggest(t("reader")))}
                          >
                            <svg
                              aria-hidden="true"
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M19.8 9.3C16.6-.3 3 .8 3.1 12.2c0 10.7 14.5 12.3 17 3M20.1 3.8l.3 6.6-6.6-.6" />
                              <path d="M5 11.3Q5 7 9.5 5.1M16.5 19.7l2.2-2.2" strokeWidth=".85" />
                            </svg>
                            {t("nameSuggestion")}
                          </button>
                        )}
                      </div>
                      {profile ? (
                        <small>{t("names")}</small>
                      ) : (
                        <>
                          <Rules visit={visit} t={t} naming />
                          <label className="village-agreement">
                            <input
                              type="checkbox"
                              checked={agreed}
                              disabled={busy}
                              onChange={(e) => setAgreed(e.target.checked)}
                            />{" "}
                            {t("nameAgreement")}
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    className={profile ? "library-strip library-save" : "library-strip library-mint"}
                    disabled={busy || !nameValid || nameRejected || (!profile && !agreed)}
                  >
                    {profile ? (
                      <span className="library-marker">{t("save")}</span>
                    ) : (
                      <>
                        <span aria-hidden="true" className="village-book-crate" />
                        {t("enterVillage")}
                      </>
                    )}
                  </button>
                  {profile && (
                    <button
                      className="library-strip"
                      type="button"
                      disabled={busy}
                      onClick={() => changeName()}
                    >
                      {t("cancel")}
                    </button>
                  )}
                </form>
              </section>
            )}
            {editor ? (
              <h1 className="sr-only">{t(editor.note ? "edit" : "recommend")}</h1>
            ) : (
              showPosts &&
              member && (
                <header className="village-picks">
                  <nav className="village-actions" aria-label={t("feed")}>
                    {(["feed", "mine", "bookmarks", "hidden"] as const).map((tab) => (
                      <button
                        key={tab}
                        disabled={busy}
                        aria-current={scope === tab ? "page" : undefined}
                        onClick={() => {
                          if (tab !== scope || !refreshing.current) void perform(() => list(tab));
                        }}
                      >
                        {t(tab === "feed" ? "all" : tab)}
                      </button>
                    ))}
                  </nav>
                </header>
              )
            )}
            {(locked || nameLimited) && (
              <p role="status">{t(mode === "read_only" ? "readOnly" : "restricted")}</p>
            )}
            {notice && !nameRejected && notice !== "readOnly" && notice !== "restricted" && (
              <p role="alert">
                {t(notice)}
                {notice === "limited" && visit.retryAfter > 0 ? " (" + visit.retryAfter + "s)" : ""}
              </p>
            )}
            {editor ? (
              <section className="village-composer">
                <div className="village-selected-book">
                  <VillageCover entry={editor.entry} placement="editor" />
                  <h2 dir="auto">{editor.entry.book.title}</h2>
                  {editor.entry.book.author && <p dir="auto">{editor.entry.book.author}</p>}
                  <small>{editor.entry.source === "yes24" ? "YES24" : "Apple Books"}</small>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (canSubmit) void perform(submit);
                  }}
                >
                  {!profile && (
                    <>
                      <label>
                        {t("nick")}
                        <input
                          disabled={busy || editor.pending}
                          value={editor.nickname}
                          maxLength={96}
                          onChange={(e) => update({ nickname: e.target.value })}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busy || editor.pending}
                        onClick={() => update({ nickname: suggest(t("reader")) })}
                      >
                        {t("suggest")}
                      </button>
                    </>
                  )}
                  <div className="village-review-paper">
                    <div className="village-review-label">
                      <label htmlFor="village-reason" className="library-marker">
                        {t("reasonTitle")}
                      </label>
                      <small id="village-limit">{size(clean(editor.reason))} / 120</small>
                    </div>
                    <textarea
                      id="village-reason"
                      aria-describedby="village-limit"
                      aria-invalid={!!editor.reason && !validReason}
                      placeholder={t("why")}
                      disabled={busy || editor.pending}
                      rows={5}
                      maxLength={1024}
                      value={editor.reason}
                      onChange={(e) => update({ reason: e.target.value })}
                    />
                  </div>
                  {editor.reason && !validReason && <small>{t("invalidReason")}</small>}
                  {!profile && !editor.pending && (
                    <>
                      <Rules visit={visit} t={t} />
                      <label>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={consent}
                          onChange={(e) => setConsent(e.target.checked)}
                        />{" "}
                        {t("consent")} {t("rulesConsent")}
                      </label>
                    </>
                  )}
                  <div className="village-post-actions">
                    <button type="button" disabled={busy} onClick={cancel}>
                      <span className="library-strip">{t(editor.pending ? "done" : "cancel")}</span>
                    </button>
                    <button type="submit" disabled={!canSubmit}>
                      <span className="library-strip library-save">
                        <span className="library-marker">
                          {t(editor.pending ? "verify" : editor.note ? "save" : "publish")}
                        </span>
                      </span>
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              showPosts && (
                <>
                  <div className="room-posts village-feed review-feed">
                    {!fetching && !displayedPosts.length && !more && scope !== "feed" && (
                      <p className="village-empty">
                        {app && <span aria-hidden="true" className="village-book-crate" />}
                        {t(scope === "hidden" ? "noHidden" : scope === "bookmarks" ? "noBookmarks" : "empty")}
                      </p>
                    )}
                    {displayedPosts.map((note) => (
                      <FeedCard
                        now={feedNow}
                        member={member}
                        details={details}
                        key={note.id}
                        note={note}
                        locale={locale}
                        busy={busy}
                        locked={locked}
                        libraryAction={member ? libraryAction(note) : null}
                        onLibraryAction={() => handleLibraryAction(note.entry)}
                        bookmarking={pendingReactions.has("bookmark:" + note.id)}
                        hidden={scope === "hidden"}
                        liking={pendingReactions.has("heart:" + note.id)}
                        onBookmark={() => reactTo(note, "bookmark")}
                        onHeart={() => reactTo(note, "heart")}
                      >
                        {!member ? null : scope === "hidden" ? (
                          <div className="village-options">
                            <button
                              type="button"
                              className="village-primary"
                              disabled={busy}
                              onClick={() =>
                                perform(async () => {
                                  await visit.run("unhide", { id: note.id });
                                  setPosts((rows) => rows.filter((row) => row.id !== note.id));
                                })
                              }
                            >
                              {t("unhide")}
                            </button>
                          </div>
                        ) : (
                          <PostMenu
                            t={t}
                            visit={visit}
                            busy={busy}
                            locked={locked}
                            perform={perform}
                            note={note}
                            onEdit={() => open(note.entry, note)}
                            onHidden={(author) => {
                              setPosts((rows) =>
                                rows.filter(
                                  (row) => row.id !== note.id && (!author || row.authorKey !== author),
                                ),
                              );
                            }}
                          />
                        )}
                      </FeedCard>
                    ))}
                    {fetching && <BookLoading className="py-4" label={t("loadingReviews")} />}
                  </div>
                  {more && !fetching && (
                    <button ref={moreButton} disabled={busy} onClick={() => perform(() => list(scope, true))}>
                      {t("more")}
                    </button>
                  )}
                </>
              )
            )}
          </>
        )}
        {surface === "web" && showPosts && !waiting && (
          <footer className="village-download">
            <p>{t("invite")}</p>
            <PillLink href={appStoreUrl(locale)} prefetch={false}>
              {t("install")} <span aria-hidden="true">↗</span>
            </PillLink>
            <div className="flex"><AppStoreQr locale={locale} /></div>
          </footer>
        )}
      </main>
      {bookPreview}
    </>
  );
}
