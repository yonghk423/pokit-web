import Image from "next/image";
import wave from "@/assets/daylight/library-wave.webp";
import { memo, useState, useEffect, useRef } from "react";
import type { Visit } from "../visit";
import type { Preview } from "../book-preview";
import { VillageCover } from "../book-preview";
import { PillButton } from "@/components/pill-button";
import type { Turn } from "@/app/api/library-notes/v1/ai/model";
import { labels, type Label } from "./labels";
import type { Locale } from "../copy";

function NanaReply({ text }: { text: string }) {
  return (
    <div className="bc-reply">
      <Image src={wave} alt="" width={38} placeholder="blur" />
      <p className="bc-message">{text}</p>
    </div>
  );
}

export const Chat = memo(function Chat({
  visit,
  locale,
  preview,
}: {
  visit: Visit;
  locale: Locale;
  preview: (p: Preview) => void;
}) {
  const t = labels(locale);
  const [history, show] = useState<Turn[]>([]);
  const [question, write] = useState("");
  const [preference, edit] = useState("");
  const [saved, remember] = useState("");
  const [pending, setPending] = useState<Turn>();
  const [error, warn] = useState<Label>();
  const [busy, setBusy] = useState(false);
  const [ready, init] = useState(false);
  const active = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history, pending]);
  async function send(
    action: "read" | "chat" | "clear" | "preference",
    text = "",
  ) {
    if (active.current || (action === "chat" && !text.trim())) return;
    const abort = new AbortController();
    active.current = abort;
    setBusy(true);
    warn(undefined);
    if (action === "chat") {
      write("");
      setPending({ question: text, answer: "" });
    }
    try {
      const response = await visit.chat(
        { action, text, locale },
        AbortSignal.any([abort.signal, AbortSignal.timeout(58000)]),
      );
      if (!response.ok)
        throw Error(
          response.status === 401
            ? "expired"
            : response.status === 429
              ? "limit"
              : "error",
        );
      if (action !== "chat") {
        const state = await response.json();
        show(state.history);
        remember(state.preference);
        edit(state.preference);
        init(true);
        return;
      }
      const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "",
        answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) throw Error("error");
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.error) throw Error("error");
          if (event.delta) {
            answer += event.delta;
            setPending({ question: text, answer });
          }
          if (event.done) {
            show((list) =>
              [...list, { question: text, answer, entry: event.entry }].slice(
                -10,
              ),
            );
            return;
          }
        }
      }
    } catch (e) {
      if (action === "chat") write(text);
      const message = e instanceof Error ? e.message : "";
      warn(message === "expired" || message === "limit" ? message : "error");
    } finally {
      active.current = null;
      setBusy(false);
      setPending(undefined);
    }
  }
  return (
    <section className="bc-content" aria-label={t("ai")}>
      <div className="bc-line">
        <b className="bc-host">
          <Image
            src={wave}
            alt=""
            width={56}
            style={{ aspectRatio: `${wave.width} / ${wave.height}` }}
            loading="eager"
            placeholder="blur"
          />
          {t("nana")}
        </b>
        {!!history.length && (
          <PillButton
            leadingIcon={false}
            disabled={busy}
            onClick={() => {
              if (confirm(t("clear") + "?")) void send("clear");
            }}
          >
            {t("clear")}
          </PillButton>
        )}
      </div>
      <div className="bc-messages" ref={log}>
        {!history.length && <NanaReply text={t("intro")} />}
        {history
          .concat(pending ? [pending] : [])
          .map(({ question, answer, entry }, i) => (
            <div key={i}>
              <p className="bc-message bc-mine">{question}</p>
              <NanaReply text={answer || t("typing")} />
              {entry && (
                <PillButton
                  className="bc-book"
                  leadingIcon={<VillageCover entry={entry} placement="feed" />}
                  onClick={(e) => preview({ entry, trigger: e.currentTarget })}
                >
                  {entry.book.title} · {entry.book.author} ›
                </PillButton>
              )}
            </div>
          ))}
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {!ready ? (
        <>
          <p className="bc-note">{t("dailyLimit")}</p>
          <details className="bc-note">
            <summary>{t("privacy")}</summary>
            {t("private")}
          </details>
          <PillButton
            className="bc-action"
            disabled={busy}
            leadingIcon={false}
            onClick={() => send("read")}
          >
            {t(error ? "retry" : "consent")}
          </PillButton>
        </>
      ) : (
        <>
          {!pending && !history.length && (
            <div className="bc-quick">
              {(["recommend", "reflect", "help", "casual"] as const).map(
                (k) => (
                  <PillButton
                    key={k}
                    leadingIcon={false}
                    disabled={busy}
                    onClick={() => send("chat", t(k))}
                  >
                    {t(k)}
                  </PillButton>
                ),
              )}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send("chat", question.trim());
            }}
          >
            <input
              aria-label={t("ask")}
              placeholder={t("ask")}
              value={question}
              onChange={(e) => write(e.target.value)}
              maxLength={500}
              disabled={busy}
            />
            <PillButton
              className="bc-action"
              leadingIcon={false}
              type="submit"
              disabled={busy || !question.trim()}
            >
              {t("send")}
            </PillButton>
          </form>
          <details>
            <summary>
              {t("memory")}
              {saved ? " ✓" : ""}
            </summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send("preference", preference.trim());
              }}
            >
              <input
                aria-label={t("memory")}
                placeholder={t("hint")}
                value={preference}
                maxLength={200}
                onChange={(e) => edit(e.target.value)}
              />
              <PillButton
                type="submit"
                leadingIcon={false}
                disabled={
                  busy || !preference.trim() || preference.trim() === saved
                }
              >
                {t("remember")}
              </PillButton>
              {saved && (
                <PillButton
                  leadingIcon={false}
                  disabled={busy}
                  onClick={() => send("preference", "")}
                >
                  {t("forget")}
                </PillButton>
              )}
            </form>
          </details>
          <small className="bc-note">{t("dailyLimit")}</small>
        </>
      )}
    </section>
  );
});
