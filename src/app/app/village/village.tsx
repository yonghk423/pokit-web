"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { appStoreUrl } from "@/config/site";
import { AppStoreQr } from "@/components/app-store-qr";
import { DaylightLinks } from "@/components/daylight-links";
import paper from "@/app/[locale]/(site)/(pages)/app/library/library.module.css";
import styles from "./village.module.css";
import { FeedCard } from "./feed-card";
import { Rules, SafetyMenu, SafetySettings, Contact } from "./safety";
import { Visit, key, storeId, type Draft } from "./visit";
import { translate, message, type Word, type Locale } from "./copy";
import { initialLanguage, VillageLanguage } from "./village-language";
import { size, clean, validText, initial } from "./validation";
import { type Entry, type Note } from "./types";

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
  note,
  children,
}: {
  note: Pick<Note, "nickname" | "reason" | "entry"> & Partial<Note>;
  children?: React.ReactNode;
}) {
  const { book, source } = note.entry;
  return (
    <article>
      <small>
        <span className={paper.marker} dir="auto">
          {note.nickname}
        </span>{" "}
        · {source === "yes24" ? "YES24" : "Apple Books"}
        {note.createdAt && (
          <time dateTime={note.createdAt}>
            {" "}
            · {note.createdAt.slice(0, 10)}
          </time>
        )}
      </small>
      <div className={styles.row}>
        <div className={styles.cover} aria-hidden>
          {book.title}
        </div>
        <div>
          <b dir="auto">{book.title}</b>
          <small dir="auto">{book.author}</small>
          <p dir="auto">{note.reason}</p>
          {children}
        </div>
      </div>
    </article>
  );
}
type Editor = {
  entry: Entry;
  note?: Note;
  draft: Draft;
  backup?: Draft;
  preview?: boolean;
  direct?: boolean;
};
function suggest(label: string) {
  return label + String(100 + Math.floor(Math.random() * 900));
}
export default function Village() {
  const [visit] = useState(() => new Visit());
  const [locale, setLocale] = useState<Locale>("en");
  const [surface, setSurface] = useState<"web" | "app" | "connecting">();
  const [fetching, setFetching] = useState<"append" | "replace">();
  const t = translate(locale);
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
  const [mine, setMine] = useState(false);
  const [more, setMore] = useState(false);
  const [saved, setSaved] = useState<
    Record<string, { id: string; result: string }>
  >({});
  const [editor, setEditor] = useState<Editor>();
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<Word>();
  const [cached, setCached] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const scroll = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const dirty = useRef(false);
  const [changed, setChanged] = useState(false);
  const pendingDraft = useRef<Promise<unknown> | undefined>(undefined);
  const app = status === "ready" && visit.app;
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  async function perform(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      await work();
    } catch (e) {
      const code = message(e);
      if (code === "maintenance") {
        setMode("off");
        setPosts([]);
        setMore(false);
        if (editor) {
          if (dirty.current)
            await persist(editor).catch(() => setNotice("storage"));
          exit();
        }
      }
      if (code === "readOnly") setMode("read_only");
      if (code === "restricted") setRestricted(true);
      setNotice(code);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function persist(e: Editor) {
    clearTimeout(timer.current);
    const job = visit.draft(storeId(e.entry), "write", e.draft);
    pendingDraft.current = job;
    return job.then(() => {
      if (job === pendingDraft.current) {
        dirty.current = false;
        setChanged(false);
        setCached(true);
      }
    });
  }
  async function list(own: boolean, append = false) {
    setFetching(append ? "append" : "replace");
    try {
      const last = posts.at(-1);
      const r = await visit.run("list", {
        scope: own ? "mine" : "feed",
        before:
          append && last ? { time: last.createdAt, id: last.id } : undefined,
      });
      setPosts((old) => (append ? [...old, ...r.posts] : r.posts));
      setMore(r.hasMore);
      policy(r);
      setProfile(r.nickname ?? "");
      setMine(own);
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
    let backup: Draft | undefined;
    try {
      backup = await visit.draft(edition, "read");
    } catch {
      if (visit.has("editing")) visit.post("editing", { open: false });
      throw Error("storage");
    }
    if (backup?.pending) {
      const result = await visit
        .run("status", {
          operation: backup.postId ? "edit" : "publish",
          key: backup.key,
        })
        .catch(() => undefined);
      if (result?.posts?.[0]) {
        merge(result.posts[0]);
        setProfile(result.posts[0].nickname);
        try {
          await visit.draft(edition, "clear");
        } catch {
          setNotice("storage");
        }
        if (visit.has("editing")) visit.post("editing", { open: false });
        return;
      }
    }
    if (
      backup &&
      (backup.postId !== note?.id || backup.version !== note?.version)
    )
      setNotice("conflict");
    else if (note && !existing) setNotice("duplicate");
    scroll.current = window.scrollY;
    window.scrollTo(0, 0);
    setConsent(false);
    setCached(false);
    dirty.current = false;
    setChanged(false);
    setEditor({
      entry: note?.entry ?? entry,
      note,
      direct,
      backup,
      draft: {
        nickname: name || suggest(t("reader")),
        reason: note?.reason ?? "",
        key: key(),
        postId: note?.id,
        version: note?.version,
      },
    });
  }
  function merge(row: Note) {
    setPosts((old) =>
      old.some((p) => p.id === row.id)
        ? old.map((p) => (p.id === row.id ? row : p))
        : [row, ...old],
    );
  }
  function exit(direct?: boolean) {
    clearTimeout(timer.current);
    pendingDraft.current = undefined;
    dirty.current = false;
    setChanged(false);
    setEditor(undefined);
    setCached(false);
    setConsent(false);
    if (visit.has("editing")) visit.post("editing", { open: false });
    requestAnimationFrame(() => window.scrollTo(0, scroll.current));
    if (direct) visit.post("close");
  }
  async function close(discard: boolean) {
    if (!editor) return;
    clearTimeout(timer.current);
    if (discard) await visit.draft(storeId(editor.entry), "clear");
    else if (dirty.current) await persist(editor);
    exit(editor.direct);
  }
  function update(patch: Partial<Draft>) {
    if (!editor) return;
    const next = {
      ...editor,
      draft: { ...editor.draft, ...patch, key: key(), pending: false },
    };
    setEditor(next);
    setNotice(undefined);
    pendingDraft.current = undefined;
    dirty.current = true;
    setChanged(true);
    setCached(false);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void persist(next).catch(() => setNotice("storage"));
    }, 1000);
  }
  async function finish(row: Note) {
    if (!editor) return;
    merge(row);
    setProfile(row.nickname);
    try {
      await visit.draft(storeId(editor.entry), "clear");
    } catch {
      setNotice("storage");
    }
    if (!editor.note) scroll.current = 0;
    exit();
  }
  async function submit() {
    if (!editor) return;
    const { note, entry, draft } = editor;
    const action = note ? "edit" : "publish";
    if (draft.pending) {
      const response = await visit.run("status", {
        operation: action,
        key: draft.key,
      });
      if (!response.pending) {
        await finish(response.posts[0]);
        return;
      }
      setEditor({ ...editor, draft: { ...draft, pending: false } });
      return;
    }
    const pending = { ...editor, draft: { ...draft, pending: true } };
    await persist(pending);
    try {
      const result = await visit.run(action, {
        key: draft.key,
        reason: clean(draft.reason),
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
              nickname: clean(draft.nickname),
            }),
      });
      await finish(result.posts[0]);
    } catch (e) {
      if (message(e) === "failed") {
        setEditor(pending);
        throw Error("uncertain");
      }
      await persist(editor);
      throw e;
    }
  }
  async function heart(note: Note) {
    const liked = !note.liked;
    merge({ ...note, liked, likes: note.likes + (liked ? 1 : -1) });
    try {
      const r = await visit.run("heart", { id: note.id, liked, key: key() });
      merge(r.posts[0]);
    } catch (e) {
      if (message(e) === "missing")
        setPosts((old) => old.filter((p) => p.id !== note.id));
      else merge(note);
      throw e;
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
  function flush() {
    if (editor && dirty.current && !editor.backup)
      void persist(editor).catch(() => setNotice("storage"));
  }
  const nativeEvent = useEffectEvent(
    (event: string, id: string, p: { selection?: Entry; month?: string }) => {
      if (event === "pause") flush();
      if (event === "resume") {
        if (p.month) setMonth(p.month);
        if (p.selection && !locked && !nameLimited) {
          if (!profile) queuedBook.current = p.selection;
          else void perform(() => open(p.selection!, undefined, true));
        }
      }
      if (event === "back") {
        const handled = !!editor;
        visit.post("backResult", { result: handled ? "handled" : "close" }, id);
        if (handled && !lock.current) void perform(() => close(false));
      }
    },
  );
  const onPause = useEffectEvent(() => {
    if (document.visibilityState === "hidden") flush();
  });
  useEffect(() => {
    const dispose = visit.connect(
      (native, lang) => {
        setSurface(native ? (lang ? "app" : "connecting") : "web");
        if (lang) setLocale(initialLanguage(native, lang));
      },
      (result, lang, month) => {
        policy(result);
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
    const pause = () => onPause();
    document.addEventListener("visibilitychange", pause);
    return () => {
      dispose();
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [visit]);
  const displayedPosts = fetching === "replace" ? [] : posts;
  const draft = editor?.draft;
  const valid =
    draft &&
    validText(clean(draft.nickname), true) &&
    validText(clean(draft.reason));
  const name = rename === undefined ? "" : clean(rename);
  const naming = app && !locked && !nameLimited && !editor && (!profile || rename !== undefined);
  const nameValid = validText(name, true);
  const nameLength = size(name);
  const nameRejected = naming && notice === "invalid";
  const nameUnavailable = nameRejected || (!nameValid && nameLength >= 2 && nameLength <= 10);
  function changeName(value?: string) {
    if (nameRejected) setNotice(undefined);
    setRename(value);
  }
  const reader = !editor && (surface === "app" || surface === "connecting");
  const headingStyle = reader ? undefined : paper.marker;
  const headerStyle = reader ? styles.readerHeader : paper.searchSlip;
  return (
    <main
      className={[paper.library, styles.page, reader && styles.reader].filter(Boolean).join(" ")}
      aria-busy={status === "waiting" || !!fetching}
      data-locale={locale}
      data-surface={surface}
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
      {app && profile && mode !== "off" && (
        <div className={styles.identity}>
          <span className={headingStyle} dir="auto">{profile}</span>
          {!locked && !nameLimited && !editor && (
            <button disabled={busy} onClick={() => {
              setRename(profile);
              window.scrollTo(0, 0);
            }}>{t("rename")}</button>
          )}
        </div>
      )}
      {!editor && (surface === "app" || surface === "connecting") && (
        <div className={styles.villageTitle} role="heading" aria-level={1}>
          <span>DAYLIGHT</span>
          <span>BOOK VILLAGE</span>
        </div>
      )}
      <div className={styles.masthead}>
        <div className={styles.street} aria-hidden />
        {status === "ready" && (
          <VillageLanguage
            locale={locale}
            label={t("language")}
            visit={visit}
            onChange={setLocale}
          />
        )}
      </div>
      {mode === "off" ? (
        <section className={paper.chartSheet}>
          <h2>{t("maintenance")}</h2>
          <div className={styles.actions}>
            <button disabled={busy} onClick={() => perform(() => list(false))}>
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
                      {t(nameUnavailable ? "nameUnavailable" : "nameHint")}
                    </label>
                    <div className={styles.nameRules}>
                      <div className={styles.nameLine}>
                        <span className={styles.initial} aria-hidden="true">
                          {name ? initial(name) : (
                            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M10 3.7C4.5 6.6 7.5 14 13 12c5.9-1.9 3.3-10.9-3.7-8M4 21q.2-7.8 8-7.1 7.6.1 7.8 7.4" />
                              <path d="M8.9 5.9q1-1.8 4-1.5M6 19.2q.2-2.4 3-3.6" strokeWidth=".75" />
                            </svg>
                          )}
                        </span>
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
                        <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                          <path d="M12 6C9.3 4 5 3.3 1.8 4.8L2 20q5-2.1 10 .5 5.5-2.8 10-.5l.1-15.3Q17 3 12 6v14.5" />
                        </svg>
                        {t("enterVillage")}
                      </>
                    )}
                  </button>
                  {profile && <button className={paper.strip} type="button" disabled={busy} onClick={()=>changeName()}>{t("cancel")}</button>}
                </form>
              </section>
            )}
            <header className={headerStyle}>
              <h1 className={headingStyle}>
                {t(
                  editor
                    ? editor.preview
                      ? "preview"
                      : editor.note
                        ? "edit"
                        : "recommend"
                    : "feed",
                )}
              </h1>
              {app && profile && rename === undefined && !editor && !locked && !nameLimited && (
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
            {(locked || nameLimited) && (
              <p role="status">
                {t(mode === "read_only" ? "readOnly" : "restricted")}
              </p>
            )}
            {notice && !nameRejected && notice !== "readOnly" && notice !== "restricted" && (
              <p
                role={
                  notice === "reported" || notice === "erased"
                    ? "status"
                    : "alert"
                }
              >
                {t(notice)}
                {notice === "limited" && visit.retryAfter > 0
                  ? " (" + visit.retryAfter + "s)"
                  : ""}
              </p>
            )}
            {editor && draft ? (
              <section className={paper.chartSheet}>
                {editor.backup ? (
                  <div className={styles.actions}>
                    <h2 dir="auto">{editor.entry.book.title}</h2>
                    <button
                      disabled={busy}
                      onClick={() => {
                        const backup = editor.backup!;
                        const same =
                          backup.version === editor.note?.version &&
                          backup.postId === editor.note?.id;
                        const next = {
                          ...editor,
                          backup: undefined,
                          draft: {
                            ...editor.draft,
                            reason: backup.reason,
                            nickname: profile || backup.nickname,
                            key: same ? backup.key : key(),
                            pending: same && backup.pending,
                          },
                          preview: same && backup.pending,
                        };
                        setEditor(next);
                        setCached(true);
                      }}
                    >
                      {t("restore")}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        perform(async () => {
                          await visit.draft(storeId(editor.entry), "clear");
                          setEditor({ ...editor, backup: undefined });
                        })
                      }
                    >
                      {t("discard")}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => perform(() => close(false))}
                    >
                      {t("cancel")}
                    </button>
                  </div>
                ) : editor.preview ? (
                  <>
                    <Card
                      note={{
                        entry: editor.entry,
                        nickname: clean(draft.nickname),
                        reason: clean(draft.reason),
                      }}
                    />
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void perform(submit);
                      }}
                    >
                      {!profile && !draft.pending && (
                        <Rules visit={visit} t={t} />
                      )}
                      {!profile && !draft.pending && (
                        <label>
                          <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                          />{" "}
                          {t("consent")} {t("rulesConsent")}
                        </label>
                      )}
                      <div className={styles.actions}>
                        {!draft.pending && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setEditor({ ...editor, preview: false })
                            }
                          >
                            ‹ {t("back")}
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={
                            busy ||
                            (!draft.pending &&
                              (locked || !valid || (!profile && !consent)))
                          }
                        >
                          {t(
                            draft.pending
                              ? "verify"
                              : editor.note
                                ? "save"
                                : "publish",
                          )}
                        </button>
                        {draft.pending && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => perform(() => close(false))}
                          >
                            {t("done")}
                          </button>
                        )}
                      </div>
                    </form>
                  </>
                ) : (
                  <>
                    <h2 dir="auto">{editor.entry.book.title}</h2>
                    <small>
                      {editor.entry.book.author} ·{" "}
                      {editor.entry.source === "yes24"
                        ? "YES24"
                        : "Apple Books"}
                    </small>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (valid) setEditor({ ...editor, preview: true });
                      }}
                    >
                      {!profile ? (
                        <>
                          <label>
                            {t("nick")}
                            <input
                              disabled={busy}
                              value={draft.nickname}
                              maxLength={96}
                              onChange={(e) =>
                                update({ nickname: e.target.value })
                              }
                            />
                          </label>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              update({ nickname: suggest(t("reader")) })
                            }
                          >
                            {t("suggest")}
                          </button>
                        </>
                      ) : (
                        <p>{profile}</p>
                      )}
                      <label>
                        {t("why")}
                        <textarea
                          disabled={busy}
                          rows={3}
                          maxLength={1024}
                          value={draft.reason}
                          onChange={(e) => update({ reason: e.target.value })}
                        />
                      </label>
                      <small>
                        {size(clean(draft.reason))} / 120{" "}
                        {cached && t("cached")}
                      </small>
                      <small>
                        {draft.reason && !valid ? t("invalid") : t("privacy")}
                      </small>
                      <button disabled={busy || !valid} type="submit">
                        {t("preview")} ›
                      </button>
                    </form>
                    <div className={styles.actions}>
                      <button
                        disabled={busy}
                        onClick={() => perform(() => close(false))}
                      >
                        {t(cached || changed ? "keep" : "cancel")}
                      </button>
                      {(cached || changed) && (
                        <button
                          disabled={busy}
                          onClick={() => perform(() => close(true))}
                        >
                          {t("discard")}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            ) : (
              <>
                {app && (
                  <nav className={styles.actions}>
                    <button
                      disabled={busy}
                      aria-current={!mine ? "page" : undefined}
                      onClick={() => perform(() => list(false))}
                    >
                      {t("all")}
                    </button>
                    <button
                      disabled={busy}
                      aria-current={mine ? "page" : undefined}
                      onClick={() => perform(() => list(true))}
                    >
                      {t("mine")}
                    </button>
                  </nav>
                )}
                <div className={app ? styles.feed : paper.chartSheet + " " + styles.sheet}>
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
                  {!fetching && !posts.length && (
                    <p className={styles.empty}>
                      {app && (
                        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M16 9c-3-2.5-8-3-13-2v17c5-1 10-.5 13 2 3-2.5 8-3 13-2V7c-5-1-10-.5-13 2Zm0 0v17" />
                          <path d="M7 12q2.5-.3 5 .6M7 16q2.5-.3 5 .6M20 12.6q2.5-.9 5-.6" />
                        </svg>
                      )}
                      {t("empty")}
                    </p>
                  )}
                  {displayedPosts.map((note) => {
                    if (!app) {
                      return (
                        <Card key={note.id} note={note.nickname ? note : { ...note, nickname: t("anonymous") }}>
                          {note.moderated && <small>{t("moderated")}</small>}
                          <div className={styles.actions}><small>♡ {note.likes}</small></div>
                        </Card>
                      );
                    }
                    const result = saved[storeId(note.entry)];
                    return (
                      <FeedCard
                        key={note.id}
                        note={note}
                        locale={locale}
                        month={month}
                        busy={busy}
                        locked={locked}
                        result={result?.result}
                        onSave={() => perform(() => add(note.entry))}
                        onReveal={result && visit.has("reveal") ? () => visit.post("reveal", { requestId: result.id }) : undefined}
                        onHeart={() => perform(() => heart(note))}
                      >
                        {note.mine ? (
                          <>
                            <button
                              disabled={busy || locked || note.moderated}
                              onClick={() =>
                                perform(() => open(note.entry, note))
                              }
                            >
                              {t("edit")}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(t("confirm")))
                                  void perform(async () => {
                                    await visit.run("remove", {
                                      id: note.id,
                                      version: note.version,
                                      key: key(),
                                    });
                                    setPosts((old) =>
                                      old.filter((n) => n.id !== note.id),
                                    );
                                  });
                              }}
                            >
                              {t("remove")}
                            </button>
                          </>
                        ) : (
                          <SafetyMenu
                            t={t}
                            visit={visit}
                            busy={busy}
                            perform={perform}
                            note={note}
                            onHidden={(author, reported) => {
                              setPosts((rows) =>
                                rows.filter(
                                  (row) =>
                                    row.id !== note.id &&
                                    (!author || row.authorKey !== author),
                                ),
                              );
                              if (reported) setNotice("reported");
                            }}
                          />
                        )}
                      </FeedCard>
                    );
                  })}
                  {fetching === "append" && <LoadingCard />}
                </div>
                {more && !fetching && (
                  <button
                    disabled={busy}
                    onClick={() => perform(() => list(mine, true))}
                  >
                    {t("more")}
                  </button>
                )}
                {app && mine && (
                  <SafetySettings
                    t={t}
                    visit={visit}
                    busy={busy}
                    perform={perform}
                    erased={() => {
                      setPosts([]);
                      setMore(false);
                      setProfile("");
                      setAgreed(false);
                      queuedBook.current = undefined;
                      setRename(undefined);
                      setSaved({});
                      setNotice("erased");
                      window.scrollTo(0, 0);
                    }}
                  />
                )}
                {!app && (
                  <footer className={styles.invitation}>
                    <p>{t("invite")}</p>
                    <a className={styles.install} href={appStoreUrl(locale)}>
                      {t("install")} ↗
                    </a>
                    <div className={styles.qr}>
                      <AppStoreQr locale={locale} />
                    </div>
                  </footer>
                )}
              </>
            )}
          </>
        )
      )}
    </main>
  );
}
