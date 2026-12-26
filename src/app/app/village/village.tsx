"use client";
import { PillButton } from "@/components/pill-button";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { appStoreUrl } from "@/config/site";
import { AppStoreQr } from "@/components/app-store-qr";
import { DaylightLinks } from "@/components/daylight-links";
import paper from "@/app/[locale]/(site)/(pages)/app/library/library.module.css";
import styles from "./village.module.css";
import { FeedCard } from "./feed-card";
import { Rules, PostMenu, Contact } from "./safety";
import { Visit, key, storeId } from "./visit";
import { translate, message, type Word, type Locale } from "./copy";
import { initialLanguage, VillageLanguage } from "./village-language";
import { ReadingDesk, useRooms } from "./sky/rooms";
import { PublicVillage } from "./sky/public-village";
import { VillageSky } from "./sky/village-sky";
import { VillageStreet } from "./village-street";
import { size, clean, validText } from "./validation";
import { type Entry, type Note } from "./types";
import { allowLibrarySave } from "./book-settings";
import { appleCountry, productUrl, useLocalEditions } from "./book-store";
import { BookButton, VillageBookPreview, VillageCover, type BookDetails, type LibraryAction, type Preview, type PreviewLabels } from "./book-preview";

function LoadingCard() {
  return (
    <div className={styles.placeholder} aria-hidden="true">
      <span className={styles.line} />
      <div className={styles.row}>
        <div className={styles.cover} />
        <div className={styles.paragraph}>
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.line} />
          <span className={styles.line} />
        </div>
      </div>
    </div>
  );
}

function Card({
  review = false,
  note,
  details,
  children,
}: {
  note: Note;
  details: BookDetails;
  review?: boolean;
  children?: React.ReactNode;
}) {
  const text = <p dir="auto">{note.reason}</p>;
  return (
    <article>
      <small>
        <span className={paper.marker} dir="auto">
          {note.nickname}
        </span>{" "}
        {note.createdAt && (
          <time dateTime={note.createdAt}>
            {" "}
            · {note.createdAt.slice(0, 10)}
          </time>
        )}
      </small>
      {review && text}
      <BookButton entry={note.entry} mine={note.mine} details={details} placement="paper" />
      {!review && text}
      {children}
    </article>
  );
}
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
export default function Village({ previewLabels }: { previewLabels: PreviewLabels }) {
  const [preview, setPreview] = useState<Preview | null>(null);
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
  const [status, setStatus] = useState<"waiting" | "ready" | "offline">(
    "waiting",
  );
  const [mode, setMode] = useState<"on" | "read_only" | "off">("on");
  const [restricted, setRestricted] = useState(false);
  const [nameLimited, setNameLimited] = useState(false);
  const locked = mode !== "on" || restricted;
  function policy(r: {
    mode?: "on" | "read_only" | "off";
    restricted?: boolean;
    nameLimited?: boolean;
  }) {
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
  const [saved, setSaved] = useState<
    Record<string, { id: string; result: string }>
  >({});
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
  const member = app && visit.member;
  const [showLogin, setShowLogin] = useState(false);
  function authenticate(provider?: "google" | "apple") {
    return perform(async () => {
      const { result } = await visit.ask(provider ? "login" : "logout", "authResult", { provider });
      if (result !== "ok" && result !== "cancelled") throw Error("failed");
    });
  }
  const editions = useLocalEditions(member, posts, preview?.entry);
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
      if (!append && next !== "mine" && reactions.current.size)
        await Promise.all(reactions.current.values());
      const last = posts.at(-1);
      const r = await visit.run("list", {
        scope: next,
        before:
          append && last ? { time: last.createdAt, id: last.id } : undefined,
      });
      if (!append) visit.markFeedRead();
      setPosts((old) => {
        if (!append) return r.posts;
        const seen = new Set(old.map(row => row.id));
        return [...old, ...r.posts.filter(row => !seen.has(row.id))];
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
    if (visit.has("editing"))
      visit.post("editing", { open: true, edition, postId: note?.id });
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
      old.some((p) => p.id === row.id)
        ? old.map((p) => (p.id === row.id ? row : p))
        : [row, ...old],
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
      setPosts((rows) =>
        rows.map((row) => row.id === note.id ? { ...row, ...fields } : row),
      );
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
    if (!allowLibrarySave || !member || editor) return;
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

  function libraryAction({ entry, mine }: { entry: Entry; mine?: boolean }, inPreview = false): LibraryAction | null {
    if (mine || !libraryEntry(entry)) return null;
    const save = saved[storeId(entry)];
    const done = save?.result === "added" || save?.result === "exists";
    // Apple Books: show this edition here; the native tab switch cannot confirm it opened.
    const opensPreview = done && entry.source === "apple-books" && !inPreview;
    const reveal = opensPreview || (done && entry.source === "yes24" && visit.has("reveal"));
    const confirmation = done ? t(save.result === "added" ? "added" : "exists") : undefined;
    const label = reveal ? t("reveal") : confirmation ?? t(save ? "retry" : "add");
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
    const idle = () => !lock.current && !reactions.current.size &&
      !document.hidden && !document.querySelector("main[inert], textarea, input:focus, details[open], dialog[open]");
    if (status !== "ready" || editor || preview || rename !== undefined ||
        mode === "off" || refreshing.current || !idle() ||
        visit.feedIsFresh()) return;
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
      if (revision.current === start && error instanceof Error &&
          ["maintenance", "restricted", "expired"].includes(error.message)) {
        if (error.message === "expired") {
          setPosts([]);
          setStatus("offline");
        } else handleFailure(error);
      }
    } finally {
      refreshing.current = false;
    }
  }
  const onVisible = useEffectEvent(() => { if (!document.hidden) void refresh(); });
  const onScroll = useEffectEvent(() => {
    if (refreshAtTop.current && window.scrollY <= 0) {
      refreshAtTop.current = false;
      void refresh();
    }
  });
  useEffect(() => {
    const visible = () => onVisible();
    const scroll = () => onScroll();
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);

  // Auto-load on approach, keeping the manual control for short feeds,
  // keyboard users and retries. Never chain requests on initial layout.
  const appendNext = useEffectEvent(() => {
    if (more && !fetching && !lock.current && !refreshing.current && !preview && !editor && !notice && !document.hidden)
      void perform(() => list(scope, true));
  });
  useEffect(() => {
    const button = moreButton.current;
    if (!button || !("IntersectionObserver" in window)) return;
    let approached = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) approached = true;
      else if (approached && window.scrollY > 0) {
        approached = false;
        appendNext();
      }
    }, { rootMargin: "0px 0px 180px" });
    observer.observe(button);
    return () => observer.disconnect();
  }, [more, fetching, scope, editor, status, mode]);

  const nativeEvent = useEffectEvent(
    (event: string, id: string, p: { selection?: Entry; month?: string; loginRequired?: boolean }) => {
      if (event === "resume") {
        if (p.month) setMonth(p.month);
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
        setStatus("ready");
        setLocale(initialLanguage(visit.app, lang));
        setMonth(month ?? "");
      },
      () => setStatus("offline"),
      (event, id, p) => nativeEvent(event, id, p),
    );
  }, [visit]);
  const scene = app && mode !== "off" && !editor;
  const rooms = useRooms({ available: scene, embedded: true, wide: false, locale, monitor: false });
  const displayedPosts = fetching === "replace" ? [] : rooms.visible(posts, scope === "hidden");
  const validReason = !!editor && validText(clean(editor.reason));
  const valid = validReason && validText(clean(editor.nickname), true);
  const canSubmit = member && !busy && (
    editor?.pending || (valid && !locked && !nameLimited && (!!profile || consent))
  );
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
  const reader = !editor && (surface === "app" || surface === "connecting");
  const headingStyle = reader ? undefined : paper.marker;
  const headerStyle = reader ? styles.readerHeader : paper.searchSlip;
  const showIdentity = member && !!profile && mode !== "off";
  const languagePicker = status === "ready" && (
    <VillageLanguage
      locale={locale}
      label={t("language")}
      visit={visit}
      onChange={setLocale}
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
  if (status === "waiting" && (!surface || surface === "web")) {
    return (
      <main className="min-h-dvh bg-village-paper px-3 py-5 text-center text-village-blue" aria-label="Village" aria-busy="true" data-locale={locale} data-surface={surface}>
        {surface === "web" && (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2" role="navigation" aria-label="Daylight">
              <DaylightLinks locale={locale} active="village" />
            </div>
            <h1 className="mt-[16vh] font-serif text-4xl">Book <i>Village</i></h1>
            <p role="status" className="mt-3">{t("loading")}</p>
          </>
        )}
      </main>
    );
  }
  if (surface === "web" && status === "ready" && mode !== "off") {
    return (
      <>
        <PublicVillage locale={locale} busy={!!fetching} languagePicker={languagePicker}
          posts={posts} inert={!!preview}
          invitation={
            <footer>
              <p>{t("invite")}</p>
              <a href={appStoreUrl(locale)}>{t("install")} ↗</a>
              <div><AppStoreQr locale={locale} /></div>
            </footer>
          }>
          {(reviews) => (
            <>
              {reviews.length > 0 && (
                <div className="public-reviews review-feed">
                  {reviews.map(note => (
                    <Card review key={note.id} details={details} note={note.nickname ? note : { ...note, nickname: t("anonymous") }}>
                      <small>♡ {note.likes}</small>
                    </Card>
                  ))}
                </div>
              )}
              {more && !fetching && <button type="button" className="mx-auto block min-h-11 px-5 text-inherit underline" ref={moreButton} disabled={busy}
                onClick={() => perform(() => list("feed", true))}>{t("more")}</button>}
              {fetching && <p role="status">{t("loading")}</p>}
              {notice && <p role="alert">{t(notice)}</p>}
            </>
          )}
        </PublicVillage>
        {bookPreview}
      </>
    );
  }
  return (
    <>
    <main
      inert={!!preview}
      className={[paper.library, styles.page, scene && "library-root", reader && styles.reader, editor && styles.composing].filter(Boolean).join(" ")}
      aria-busy={status === "waiting" || !!fetching}
      data-locale={locale}
      data-surface={surface}
      data-webview={scene ? "village" : undefined}
      data-room={rooms.room}
      aria-label="Village"
    >
      {(!surface || surface === "web") && (
        <div
          className={styles.siteLinks}
          role="navigation"
          aria-label="Daylight"
        >
          {surface === "web" && (
            <DaylightLinks locale={locale} active="village" />
          )}
        </div>
      )}
      {status === "waiting" && (surface === "app" || surface === "connecting") && (
        <div className={styles.identity} aria-hidden>
          <span className={styles.line} />
        </div>
      )}
      {editor ? (
        <div className={styles.editorBar}>
          {profile && <span dir="auto">{profile}</span>}
          {languagePicker}
          <button type="button" aria-label={t("close")} disabled={busy} onClick={cancel}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M5 5 19 19M19 5 5 19" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : showIdentity && (
        <div className={styles.identity}>
          <span className={headingStyle} dir="auto">{profile}</span>
          {languagePicker}
          {!locked && !nameLimited && (
            <button disabled={busy} onClick={() => {
              revision.current++;
              setRename(profile);
              window.scrollTo(0, 0);
            }}>{t("rename")}</button>
          )}
        </div>
      )}
      {!scene && !editor && (surface === "app" || surface === "connecting") && (
        <div className={styles.villageTitle} role="heading" aria-level={1}>
          <span>DAYLIGHT</span>
          <span>BOOK VILLAGE</span>
        </div>
      )}
      {!editor && !scene && (
        <div className={styles.masthead}>
          <VillageStreet />
          {!showIdentity && languagePicker}
        </div>
      )}
      {mode === "off" ? (
        <section className={paper.chartSheet}>
          <h2>{t("maintenance")}</h2>
          <div className={styles.actions}>
            <button disabled={busy} onClick={() => perform(() => list("feed"))}>
              {t("retry")}
            </button>
            {app && (
              <button onClick={() => visit.post("close")}>
                {t("library")}
              </button>
            )}
          </div>
          <Contact visit={visit} t={t} />
        </section>
      ) : status === "offline" ? (
        <button onClick={() => location.reload()}>{t("retry")}</button>
      ) : status === "waiting" ? (
        <>
          <header className={headerStyle}>
            {surface === "web" || surface === "app" ? (
              <h1 className={headingStyle}>{t("feed")}</h1>
            ) : (
              <span className={styles.line} aria-hidden />
            )}
            {(surface === "app" || surface === "connecting") && (
              <span className={styles.line} aria-hidden />
            )}
          </header>
          {(surface === "app" || surface === "connecting") && (
            <div className={styles.navPreview} aria-hidden>
              <span className={styles.line} />
              <span className={styles.line} />
              <span className={styles.line} />
            </div>
          )}
          <div className={surface === "app" || surface === "connecting" ? styles.feed : paper.chartSheet + " " + styles.sheet}>
            <span className="sr-only" role="status">
              {t("loading")}
            </span>
            <LoadingCard />
            <LoadingCard />
          </div>
        </>
      ) : (
        status === "ready" && (
          <>
            {scene && !showIdentity && !visit.has("social") && <div className="webview-language">{languagePicker}</div>}
            {app && visit.has("social") && !editor && (
              <div className="webview-account flex flex-wrap items-center justify-center gap-2">
                {!showIdentity && languagePicker}
                {member ? (
                  <PillButton disabled={busy} onClick={() => authenticate()}>{t("logout")}</PillButton>
                ) : (
                  <>
                    <PillButton disabled={busy} aria-expanded={showLogin} onClick={() => setShowLogin(!showLogin)}>
                      {t("login")}
                    </PillButton>
                    {showLogin && (
                      <>
                        <PillButton data-provider="google" disabled={busy} onClick={() => authenticate("google")}>
                          {t("google")}
                        </PillButton>
                        <PillButton data-provider="apple" disabled={busy} onClick={() => authenticate("apple")}>
                          {t("apple")}
                        </PillButton>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
            {scene && (
              <>
                <VillageSky embedded locale={locale} rooms={rooms} inert={!!preview} />
                <ReadingDesk state={rooms} locale={locale} posts={fetching === "replace" ? [] : posts}
                  scope={scope} disabled={busy}
                  write={member && profile && rename === undefined && !locked && !nameLimited
                    ? (entry) => perform(() => open(entry)) : undefined} />
              </>
            )}
            {naming && (
              <section className={styles.naming}>
                <form onSubmit={e => {
                  e.preventDefault();
                  if (!nameValid || nameRejected || (!profile && !agreed)) return;
                  void perform(async () => {
                    const result = await visit.run("rename", profile
                      ? { nickname: name }
                      : { nickname: name, create: true, consent: agreed, consentVersion: 1 });
                    if (!result.nickname) throw Error("failed");
                    const savedName = result.nickname;
                    setProfile(savedName);
                    setPosts(old => old.map(n => n.mine ? {...n,nickname:savedName} : n));
                    setRename(undefined);
                    setAgreed(false);
                    const entry = queuedBook.current;
                    queuedBook.current = undefined;
                    if (entry) await open(entry,undefined,true);
                  });
                }}>
                  <div className={paper.chartSheet + " " + styles.namePaper}>
                    <h2><span className={paper.marker}>{t(profile ? "rename" : "welcomeName")}</span></h2>
                    <label htmlFor="village-name" aria-live="polite" data-error={nameUnavailable || nameLength > 10}>
                      {t(notice === "nicknameTaken" ? "nicknameTaken" : nameUnavailable ? "nameUnavailable" : "nameHint")}
                    </label>
                    <div className={styles.nameRules}>
                      <div className={styles.nameLine}>
                        <input id="village-name" placeholder={t("namePlaceholder")} disabled={busy} autoComplete="off" maxLength={96} value={rename ?? ""}
                          aria-invalid={nameRejected || (!!name && !nameValid)}
                          onChange={e=>changeName(e.target.value)} />
                        {!profile && (
                          <button type="button" disabled={busy} onClick={() => changeName(suggest(t("reader")))}>
                            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M19.8 9.3C16.6-.3 3 .8 3.1 12.2c0 10.7 14.5 12.3 17 3M20.1 3.8l.3 6.6-6.6-.6" />
                              <path d="M5 11.3Q5 7 9.5 5.1M16.5 19.7l2.2-2.2" strokeWidth=".85" />
                            </svg>
                            {t("nameSuggestion")}
                          </button>
                        )}
                      </div>
                      {profile ? <small>{t("names")}</small> : (
                        <>
                          <Rules visit={visit} t={t} naming />
                          <label className={styles.agreement}><input type="checkbox" checked={agreed} disabled={busy}
                            onChange={e=>setAgreed(e.target.checked)} /> {t("nameAgreement")}</label>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    className={paper.strip + " " + (profile ? paper.save : paper.mint)}
                    disabled={busy || !nameValid || nameRejected || (!profile && !agreed)}
                  >
                    {profile ? <span className={paper.marker}>{t("save")}</span> : (
                      <>
                        <span aria-hidden="true" className={styles.bookCrate} />
                        {t("enterVillage")}
                      </>
                    )}
                  </button>
                  {profile && <button className={paper.strip} type="button" disabled={busy} onClick={()=>changeName()}>{t("cancel")}</button>}
                </form>
              </section>
            )}
            {editor ? (
              <h1 className="sr-only">{t(editor.note ? "edit" : "recommend")}</h1>
            ) : (
              <header className={headerStyle}>
                {rooms.room !== "cafe" && <h1 className={headingStyle}>{t("feed")}</h1>}
                {member && profile && rename === undefined && !locked && !nameLimited && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform(async () => {
                        const response = await visit.ask("pick", "picked", {});
                        if (response.result === "selected" && response.selection)
                          await open(response.selection);
                      })
                    }
                  >
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m16 4 1.4-1.4a2.85 2.85 0 0 1 4 4L8 20l-6 2 2-6L16 4Zm-2 2 4 4" />
                    </svg>
                    {t("recommend")}
                  </button>
                )}
              </header>
            )}
            {(locked || nameLimited) && (
              <p role="status">
                {t(mode === "read_only" ? "readOnly" : "restricted")}
              </p>
            )}
            {notice && !nameRejected && notice !== "readOnly" && notice !== "restricted" && (
              <p role="alert">
                {t(notice)}
                {notice === "limited" && visit.retryAfter > 0
                  ? " (" + visit.retryAfter + "s)"
                  : ""}
              </p>
            )}
            {editor ? (
              <section className={styles.composer}>
                <div className={styles.selectedBook}>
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
                  <div className={styles.reviewPaper}>
                    <div className={styles.reviewLabel}>
                      <label htmlFor="village-reason" className={paper.marker}>{t("reasonTitle")}</label>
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
                  <div className={styles.postActions}>
                    <button type="button" disabled={busy} onClick={cancel}>
                      <span className={paper.strip}>{t(editor.pending ? "done" : "cancel")}</span>
                    </button>
                    <button type="submit" disabled={!canSubmit}>
                      <span className={paper.strip + " " + paper.save}>
                        <span className={paper.marker}>
                          {t(editor.pending ? "verify" : editor.note ? "save" : "publish")}
                        </span>
                      </span>
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <>
                {member && (
                  <nav className={styles.actions}>
                    {(["feed", "mine", "bookmarks", "hidden"] as const).map((tab) => (
                      <button
                        key={tab}
                        disabled={busy}
                        aria-current={scope === tab ? "page" : undefined}
                        onClick={() => { if (tab !== scope || !refreshing.current) void perform(() => list(tab)); }}
                      >
                        {t(tab === "feed" ? "all" : tab)}
                      </button>
                    ))}
                  </nav>
                )}
                <div className={app ? [styles.feed, rooms.room === "cafe" && "review-feed"].filter(Boolean).join(" ") : paper.chartSheet + " " + styles.sheet}>
                  {fetching && (
                    <span className="sr-only" role="status">
                      {t("loading")}
                    </span>
                  )}
                  {fetching === "replace" && (
                    <>
                      <LoadingCard />
                      <LoadingCard />
                    </>
                  )}
                  {rooms.room !== "cafe" && !fetching && !posts.length && !more && (
                    <p className={styles.empty}>
                      {app && (
                        <span aria-hidden="true" className={styles.bookCrate} />
                      )}
                      {t(scope === "hidden" ? "noHidden" : scope === "bookmarks" ? "noBookmarks" : "empty")}
                    </p>
                  )}
                  {displayedPosts.map((note) => {
                    if (!member) {
                      return (
                        <Card review={rooms.room === "cafe"} key={note.id} details={details} note={note.nickname ? note : { ...note, nickname: t("anonymous") }}>
                          {note.moderated && <small>{t("moderated")}</small>}
                          <div className={styles.actions}><small>♡ {note.likes}</small></div>
                        </Card>
                      );
                    }
                    return (
                      <FeedCard
                        details={details}
                        key={note.id}
                        note={note}
                        locale={locale}
                        busy={busy}
                        locked={locked}
                        libraryAction={libraryAction(note)}
                        onLibraryAction={() => handleLibraryAction(note.entry)}
                        bookmarking={pendingReactions.has("bookmark:" + note.id)}
                        hidden={scope === "hidden"}
                        liking={pendingReactions.has("heart:" + note.id)}
                        onBookmark={() => reactTo(note, "bookmark")}
                        onHeart={() => reactTo(note, "heart")}
                      >
                        {scope === "hidden" ? (
                          <div className={styles.options}>
                            <button type="button" className={styles.primary} disabled={busy}
                              onClick={() => perform(async () => {
                                await visit.run("unhide", { id: note.id });
                                setPosts(rows => rows.filter(row => row.id !== note.id));
                              })}>
                              {t("unhide")}
                            </button>
                          </div>
                        ) : <PostMenu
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
                                (row) =>
                                  row.id !== note.id &&
                                  (!author || row.authorKey !== author),
                              ),
                            );
                          }}
                        />}
                      </FeedCard>
                    );
                  })}
                  {fetching === "append" && <LoadingCard />}
                </div>
                {more && !fetching && (
                  <button
                    ref={moreButton}
                    disabled={busy}
                    onClick={() => perform(() => list(scope, true))}
                  >
                    {t("more")}
                  </button>
                )}
              </>
            )}
          </>
        )
      )}
    </main>
    {bookPreview}
    </>
  );
}
