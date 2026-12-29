import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import type { Locale } from "../copy";
import type { Visit } from "../visit";
import { Reader } from "../sky/readers";
import { poses } from "@/lib/village-poses";
import { labels } from "./labels";
import type { Room } from "./room";
import { useMessages, type Line } from "./use-messages";

const paths = {
  chat: "M20.7 15a4 4 0 0 1-4 4H10L5 22v-3.2a4 4 0 0 1-2.4-3.7V7.3a4 4 0 0 1 4-4h10.1a4 4 0 0 1 4 4zM7 9h9M7 13h5",
  bell: "M5 17h14l-2-3V9A5 5 0 0 0 7 9v5ZM10 20q2 2 4 0M12 4V2",
  silent: "M5 5l15 15M8 9v5l-2 3h10M10 20q2 2 4 0M12 4V2M10 4a5 5 0 0 1 7 5v4",
  down: "M6 9l6 6 6-6",
  up: "M6 15l6-6 6 6",
  arrow: "M12 19V5m-6 6 6-6 6 6",
  smile: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 14q4 5 8 0M9 9v1m6-1v1",
  more: "M5 12h.5M12 12h.5M19 12h.5",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="19"
      height="19"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const muteKey = "village.cafe.chat.muted";
const wide = "(min-width: 960px)";
function readMute() {
  try {
    return localStorage.getItem(muteKey) === "1";
  } catch {
    return false;
  }
}

export function PublicChat({
  locale,
  visit,
  room,
  pose,
  share,
  paused,
  profile,
  locked,
  signIn,
  onBlocked,
}: {
  locale: Locale;
  visit: Visit;
  room: Room | null | undefined;
  pose: number;
  share: boolean;
  paused: boolean;
  profile: string;
  locked: boolean;
  signIn: () => void;
  onBlocked: () => void;
}) {
  const t = labels(locale);
  const [open, setOpen] = useState(
    () => typeof window !== "undefined" && matchMedia(wide).matches,
  );
  const [muted, setMuted] = useState(readMute);
  const [draft, setDraft] = useState("");
  const [picker, setPicker] = useState(false);
  const [selected, select] = useState<Line>();
  const [unread, count] = useState(0);
  const box = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  const pinned = useRef(true);
  const retryId = useRef("");
  const previous = useRef<string | undefined>(undefined);
  const { lines, change, busy, failure, writeError, retry, edit } = useMessages(
    visit,
    room,
    paused,
  );
  const last = lines?.at(-1);
  const name = (line: Line) =>
    line.mine ? t("me") : line.name || t("guest") + " " + line.guest;
  const formatter = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
  const toEnd = () => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
    pinned.current = true;
    count(0);
  };
  useEffect(() => {
    const el = box.current;
    const viewport = window.visualViewport;
    if (!el || !open || !viewport) return;
    const adjust = () => {
      // iOS can pan the visual viewport without resizing the WebView.
      const bottom = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      el.style.setProperty("--chat-bottom", bottom + "px");
      el.style.setProperty("--chat-view", viewport.height + "px");
      if (pinned.current && log.current)
        log.current.scrollTop = log.current.scrollHeight;
    };
    adjust();
    viewport.addEventListener("resize", adjust);
    viewport.addEventListener("scroll", adjust);
    return () => {
      viewport.removeEventListener("resize", adjust);
      viewport.removeEventListener("scroll", adjust);
      el.style.removeProperty("--chat-bottom");
      el.style.removeProperty("--chat-view");
    };
  }, [open]);
  useEffect(() => {
    if (!lines) return;
    const before = previous.current;
    const fresh =
      before === undefined
        ? []
        : lines.filter((m) => BigInt(m.id) > BigInt(before));
    if (last && (!before || BigInt(last.id) > BigInt(before)))
      previous.current = last.id;
    else previous.current ??= "0";
    const follow = open && (pinned.current || fresh.at(-1)?.mine);
    const frame = requestAnimationFrame(() => {
      if (follow) toEnd();
      else if (fresh.length)
        count((n) => n + fresh.filter((m) => !m.mine).length);
      else if (!lines.length) count(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [lines, last, open, picker]);
  function toggle() {
    pinned.current = true;
    setOpen(!open);
    setPicker(false);
    count(0);
    requestAnimationFrame(() =>
      box.current
        ?.querySelector<HTMLButtonElement>(".bc-toggle")
        ?.focus({ preventScroll: true }),
    );
  }
  function mute() {
    setMuted(!muted);
    count(0);
    try {
      localStorage.setItem(muteKey, muted ? "0" : "1");
    } catch {
      /* No persistence in private mode. */
    }
  }
  async function submit() {
    const text = draft.trim();
    if (!text || busy || locked || !profile) return;
    retryId.current ||= crypto.randomUUID();
    const request = retryId.current;
    setPicker(false);
    const ok = await change({ action: "send", text, share, pose, request });
    if (ok && request === retryId.current) {
      retryId.current = "";
      setDraft("");
    }
  }
  function compose(value: string) {
    if (value.length > 300) return;
    setDraft(value);
    retryId.current = "";
    edit();
  }
  const title = (
    <>
      <Icon name="chat" />
      <strong>{t("publicChat")}</strong>
    </>
  );
  const status = room ? (
    <small className="bc-online">
      <i className="bc-dot" />
      {room.visitors.length}
      {t("count")}
    </small>
  ) : null;

  return (
    <aside
      className="bc-chat"
      data-open={open}
      ref={box}
      aria-label={t("publicChat")}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open && !dialog.current?.open) {
          if (picker) setPicker(false);
          else toggle();
        }
      }}
    >
      {!open ? (
        <PillButton
          leadingIcon={false}
          className="bc-toggle bc-preview"
          onClick={toggle}
          aria-expanded={false}
          aria-label={t("expand")}
        >
          <span className="bc-preview-badge">
            <Icon name="chat" />
          </span>
          <span className="bc-summary">
            <strong>
              {t("publicChat")}{" "}
              {!muted && unread > 0 && (
                <span className="bc-unread">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </strong>
            <span dir="auto">
              {muted ? (
                t("muted")
              ) : last ? (
                <>
                  <bdi>{name(last)}</bdi> · {last.text}
                </>
              ) : (
                t(failure ? "offline" : "firstChat")
              )}
            </span>
          </span>
          <Icon name="up" />
        </PillButton>
      ) : (
        <>
          <header
            className="bc-chat-head"
            onPointerDown={(e) => {
              if ((e.target as Element).closest("button")) return;
              drag.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (drag.current !== null && e.clientY - drag.current > 40)
                toggle();
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
          >
            {title}
            {status}
            <PillButton
              leadingIcon={false}
              onClick={mute}
              aria-label={t(muted ? "unmute" : "mute")}
              aria-pressed={muted}
              title={t(muted ? "unmute" : "mute")}
            >
              <Icon name={muted ? "silent" : "bell"} />
            </PillButton>
            <PillButton
              leadingIcon={false}
              className="bc-toggle"
              onClick={toggle}
              aria-expanded={true}
              aria-label={t("fold")}
            >
              <Icon name="down" />
            </PillButton>
          </header>
          <div
            className="bc-chat-log"
            role="log"
            aria-live={muted ? "off" : "polite"}
            ref={log}
            onScroll={(e) => {
              const el = e.currentTarget;
              pinned.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 24;
              if (pinned.current) count(0);
            }}
          >
            {lines?.map((line) => (
              <div key={line.id} className="bc-chat-line" data-mine={line.mine}>
                {!line.mine && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 36 36"
                    className="bc-avatar"
                  >
                    <Reader
                      person={(poses[line.pose] ?? poses[0]).id}
                      x={(poses[line.pose] ?? poses[0]).faceX}
                      floor={92}
                      height={88}
                    />
                  </svg>
                )}
                <div className="bc-chat-body">
                  <div className="bc-by">
                    <bdi>{name(line)}</bdi>
                    <time dateTime={line.sent}>
                      {formatter.format(new Date(line.sent))}
                    </time>
                    {visit.member && (
                      <PillButton
                        leadingIcon={false}
                        aria-label={t("moreChat")}
                        onClick={() => {
                          select(line);
                          dialog.current?.showModal();
                        }}
                      >
                        <Icon name="more" />
                      </PillButton>
                    )}
                  </div>
                  <p className="bc-bubble" dir="auto">
                    {line.text}
                  </p>
                </div>
              </div>
            ))}
            {!lines?.length && !failure && (
              <div className="bc-chat-empty">
                <Icon name="chat" />
                <strong>{t(lines ? "firstChat" : "connecting")}</strong>
                {lines && <small>{t("firstHint")}</small>}
              </div>
            )}
          </div>
          {!muted && unread > 0 && (
            <PillButton leadingIcon={false} className="bc-jump" onClick={toEnd}>
              {t("latest")} {unread} ↓
            </PillButton>
          )}
          <footer className="bc-compose">
            {(failure || writeError) && (
              <div role="alert">
                {t(writeError ?? failure ?? "error")}
                {failure && !writeError && (
                  <PillButton leadingIcon={false} onClick={retry}>
                    {t("retry")}
                  </PillButton>
                )}
              </div>
            )}
            {locked ? (
              <small>{t("readOnly")}</small>
            ) : !profile ? (
              <PillButton
                leadingIcon={false}
                className="bc-join"
                onClick={signIn}
              >
                {t("login")} ›
              </PillButton>
            ) : (
              <>
                <small>
                  <bdi>{share ? profile : t("anonymous")}</bdi> ·{" "}
                  {t("publicHint")}
                </small>
                {picker && (
                  <div className="bc-emojis">
                    {["👋", "☕", "📚", "❤️", "👏", "😊"].map((emoji) => (
                      <PillButton
                        key={emoji}
                        leadingIcon={false}
                        onClick={() => {
                          compose(draft + emoji);
                          setPicker(false);
                          input.current?.focus();
                        }}
                      >
                        {emoji}
                      </PillButton>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                >
                  <PillButton
                    leadingIcon={false}
                    aria-label={t("emoji")}
                    aria-expanded={picker}
                    onClick={() => setPicker(!picker)}
                  >
                    <Icon name="smile" />
                  </PillButton>
                  <input
                    aria-label={t("publicInput")}
                    placeholder={t("publicInput")}
                    autoComplete="off"
                    enterKeyHint="send"
                    ref={input}
                    value={draft}
                    maxLength={300}
                    onChange={(e) => compose(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        (e.nativeEvent.isComposing || e.keyCode === 229)
                      )
                        e.preventDefault();
                    }}
                  />
                  <PillButton
                    type="submit"
                    leadingIcon={false}
                    aria-label={t("send")}
                    className="bc-send"
                    disabled={busy || !draft.trim() || paused}
                    onMouseDown={(e) => e.preventDefault()}
                  >
                    <Icon name="arrow" />
                  </PillButton>
                </form>
              </>
            )}
          </footer>
          <dialog
            ref={dialog}
            aria-label={t("moreChat")}
            onClose={() => select(undefined)}
          >
            {selected && (
              <>
                <p dir="auto" className="bc-choice">
                  {selected.text}
                </p>
                <p>{t(selected.mine ? "deleteAsk" : "blockHint")}</p>
                {writeError && <p role="alert">{t(writeError)}</p>}
                <PillButton
                  leadingIcon={false}
                  className="bc-action"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await change({
                        action: selected.mine ? "remove" : "block",
                        id: selected.id,
                      })
                    ) {
                      dialog.current?.close();
                      if (!selected.mine) onBlocked();
                    }
                  }}
                >
                  {t(selected.mine ? "deleteChat" : "blockChat")}
                </PillButton>
                <PillButton
                  leadingIcon={false}
                  onClick={() => dialog.current?.close()}
                >
                  {t("close")}
                </PillButton>
              </>
            )}
          </dialog>
        </>
      )}
    </aside>
  );
}
