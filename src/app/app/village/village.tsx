"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { appStoreUrl } from "@/config/site";
import { yourdayFont } from "@/lib/yourday-font";
import paper from "@/app/[locale]/(site)/(pages)/app/library/library.module.css";
import styles from "./village.module.css";
import { Rules, SafetyMenu, SafetySettings, Contact } from "./safety";
import { Visit, key, storeId, type Draft } from "./visit";
import { translate, message, type Word, type Locale } from "./copy";
import { initialLanguage, VillageLanguage } from "./village-language";
import { size, clean, validText } from "./validation";
import { type Entry, type Note } from "./types";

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
        if (p.selection && !locked && !nameLimited)
          void perform(() => open(p.selection!, undefined, true));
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
  const draft = editor?.draft;
  const valid =
    draft &&
    validText(clean(draft.nickname), true) &&
    validText(clean(draft.reason));
  const name = rename === undefined ? "" : clean(rename);
  return (
    <main
      className={paper.library + " " + yourdayFont.variable + " " + styles.page}
      data-locale={locale}
      aria-label="Village"
    >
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
      ) : (
        status === "ready" && (
          <>
            <header className={paper.searchSlip}>
              <h1 className={paper.marker}>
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
              {app && !editor && !locked && !nameLimited && (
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
                  ✎ {t("recommend")}
                </button>
              )}
            </header>
            {(locked || nameLimited) && (
              <p role="status">
                {t(mode === "read_only" ? "readOnly" : "restricted")}
              </p>
            )}
            {notice && notice !== "readOnly" && notice !== "restricted" && (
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
                {mine &&
                  !locked &&
                  !nameLimited &&
                  profile &&
                  (rename === undefined ? (
                    <button onClick={() => setRename(profile)}>
                      {profile} · {t("rename")}
                    </button>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void perform(async () => {
                          await visit.run("rename", { nickname: name });
                          setProfile(name);
                          setPosts((old) =>
                            old.map((n) => ({ ...n, nickname: name })),
                          );
                          setRename(undefined);
                        });
                      }}
                    >
                      <label>
                        {t("nick")}
                        <input
                          maxLength={96}
                          value={rename}
                          onChange={(e) => setRename(e.target.value)}
                        />
                      </label>
                      <small>
                        {t(validText(name, true) ? "names" : "invalid")}
                      </small>
                      <button disabled={busy || !validText(name, true)}>
                        {t("save")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRename(undefined)}
                      >
                        {t("cancel")}
                      </button>
                    </form>
                  ))}
                <div className={paper.chartSheet + " " + styles.sheet}>
                  {!posts.length && (
                    <p className={styles.empty}>{t("empty")}</p>
                  )}
                  {posts.map((note) => {
                    const result = saved[storeId(note.entry)],
                      done =
                        result?.result === "added" ||
                        result?.result === "exists";
                    return (
                      <Card
                        key={note.id}
                        note={
                          note.nickname
                            ? note
                            : { ...note, nickname: t("anonymous") }
                        }
                      >
                        {note.moderated && <small>{t("moderated")}</small>}
                        <div className={styles.actions}>
                          {!app || note.mine ? (
                            <small>♡ {note.likes}</small>
                          ) : (
                            <button
                              aria-label={t("like") + " " + note.likes}
                              aria-pressed={note.liked}
                              disabled={busy || locked}
                              onClick={() => perform(() => heart(note))}
                            >
                              {note.liked ? "♥" : "♡"} {note.likes}
                            </button>
                          )}
                          {app && note.mine && (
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
                          )}
                          {app && !note.mine && (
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
                          {app &&
                            !note.mine &&
                            (done ? (
                              <>
                                <small>
                                  {t(
                                    result.result === "added"
                                      ? "added"
                                      : "exists",
                                  )}
                                </small>
                                {visit.has("reveal") && (
                                  <button
                                    onClick={() =>
                                      visit.post("reveal", {
                                        requestId: result.id,
                                      })
                                    }
                                  >
                                    {t("reveal")}
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                disabled={busy}
                                onClick={() => perform(() => add(note.entry))}
                              >
                                {result
                                  ? t("retry")
                                  : "＋ " +
                                    t("add") +
                                    (month ? " · " + month : "")}
                              </button>
                            ))}
                        </div>
                      </Card>
                    );
                  })}
                </div>
                {more && (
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
                    <a href={appStoreUrl(locale)}>{t("install")} ↗</a>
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
