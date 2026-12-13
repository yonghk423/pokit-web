"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import { ages, countries, genders, messageLimit, type ChatMessage } from "@/lib/library-chat";
import { SupportEmailLink } from "@/components/support-email-link";
import { chatCopy } from "./chat-copy";

const api = "/api/library-chat";
const headers = { "x-library-chat": "1", "content-type": "application/json" };
const marker = "daylight:last-seen-reply";

function lastSeen() {
  try {
    return localStorage.getItem(marker);
  } catch {
    return null;
  }
}

function remember(value: string | null) {
  try {
    if (value === null) localStorage.removeItem(marker);
    else localStorage.setItem(marker, value);
  } catch {
    /* Messages are still available through the HttpOnly cookie. */
  }
}

export function useOperatorChat(active: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [seen, setSeen] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<"limited" | "failure" | null>(null);
  const [draft, setDraft] = useState("");
  const requestId = useRef<string | null>(null);
  const generation = useRef(0);
  const tracking = Boolean(seen);
  const latest = messages.findLast((m) => m.sender === "operator")?.id;
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    try {
      const response = await fetch(api, { headers, cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (generation.current !== version) return;
      setMessages(data.messages);
      setStatus("ready");
      if (!data.messages.length) {
        remember(null);
        setSeen(null);
      }
    } catch {
      if (version === generation.current) setStatus("error");
    }
  }, []);

  useEffect(() => {
    setSeen(lastSeen());
  }, []);
  useEffect(() => {
    if (sending || (!active && !tracking)) return;
    if (active) setStatus((old) => (old === "idle" ? "loading" : old));
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const invalidate = () => {
      generation.current++;
    };
    update();
    const timer = setInterval(update, active ? 6000 : 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      invalidate();
    };
  }, [active, tracking, sending, refresh]);
  useEffect(() => {
    if (active && messages.length) {
      const id = latest || "waiting";
      setSeen(id);
      remember(id);
    }
  }, [latest, active, messages.length]);

  async function send(profile?: Record<string, unknown>) {
    if (sending || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      requestId.current ??= crypto.randomUUID();
      const res = await fetch(api, {
        method: "POST",
        headers,
        body: JSON.stringify({ body: draft.trim(), id: requestId.current, profile }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? "limited" : "failure");
        return;
      }
      requestId.current = null;
      setDraft("");
      remember(seen || "waiting");
      setSeen(seen || "waiting");
      await refresh();
    } catch {
      setError("failure");
    } finally {
      setSending(false);
    }
  }

  async function reset() {
    if (sending) return;
    setSending(true);
    try {
      const res = await fetch(api, { method: "DELETE", headers });
      if (!res.ok) throw new Error();
      remember(null);
      setSeen(null);
      setMessages([]);
      setError(null);
      setDraft("");
      requestId.current = null;
    } catch {
      setStatus("error");
    } finally {
      setSending(false);
    }
  }

  return {
    messages,
    unread: !!latest && !active && latest !== seen,
    status,
    sending,
    error,
    draft,
    refresh,
    send,
    reset,
    edit: (text: string) => {
      requestId.current = null;
      setDraft(text);
      setError(null);
    },
  };
}

export function OperatorChat({
  locale,
  inApp,
  chat,
}: {
  locale: Locale;
  inApp: boolean;
  chat: ReturnType<typeof useOperatorChat>;
}) {
  const t = chatCopy[locale];
  const { messages, status, sending, error, draft } = chat;
  const [consent, setConsent] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const countryOptions = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    return countries
      .map((code) => [code, names.of(code) || code])
      .sort((a, b) => a[1].localeCompare(b[1], locale));
  }, [locale]);
  const first = messages.length === 0;
  const latest = messages.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    if (first && !consent) return;
    void chat.send(
      first
        ? {
            locale,
            source: inApp ? "webview" : "web",
            consent,
            country: fields.get("country"),
            gender: fields.get("gender"),
            age: fields.get("age"),
          }
        : undefined,
    );
  }

  return (
    <div className="px-4 pt-3 text-[0.95em]">
      {status === "error" && (
        <div role="alert" className="mb-2 rounded-xl bg-(--guide-cream) p-2 text-sm text-[#755930]">
          {t.sync}{" "}
          <button className="underline" onClick={chat.refresh}>
            {t.retry}
          </button>{" "}
          · <SupportEmailLink />
        </div>
      )}
      {status === "idle" || status === "loading" ? (
        <p role="status">…</p>
      ) : (
        <form onSubmit={submit}>
          {first ? (
            <fieldset disabled={sending} className="m-0 min-w-0 border-0 p-0">
              <div className="grid grid-cols-2 gap-2">
                {(["country", "gender", "age"] as const).map((name) => (
                  <label key={name} className={name === "country" ? "col-span-2" : "min-w-0"}>
                    {t[name]}
                    <select
                      name={name}
                      defaultValue=""
                      className="mt-1 block min-h-10 w-full rounded-xl border border-ink/20 bg-white/75 px-2 text-base"
                    >
                      <option value="">{t.skip}</option>
                      {name === "country"
                        ? countryOptions.map(([code, label]) => (
                            <option key={code} value={code}>
                              {label}
                            </option>
                          ))
                        : name === "age"
                          ? ages.map((age) => <option key={age}>{age}</option>)
                          : genders.map((value, index) => (
                              <option key={value} value={value}>
                                {t.genders[index]}
                              </option>
                            ))}
                    </select>
                  </label>
                ))}
              </div>
              <p className="my-2 text-sm leading-snug text-muted">{t.note}</p>
              <label className="flex items-start gap-2 text-sm leading-snug">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-(--guide-accent)"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                {t.consent}
              </label>
            </fieldset>
          ) : (
            <>
              <div className="flex items-start gap-2 pb-2 text-sm text-muted">
                <p className="m-0 flex-1">{t.waiting}</p>
                <button
                  type="button"
                  className="min-h-9 cursor-pointer px-1 underline"
                  disabled={sending}
                  onClick={() => {
                    if (window.confirm(t.confirm)) {
                      setConsent(false);
                      void chat.reset();
                    }
                  }}
                >
                  {t.reset}
                </button>
              </div>
              <div
                role="log"
                aria-live="polite"
                ref={log}
                className="library-scrollbar flex max-h-[min(32dvh,17rem)] flex-col gap-3 overflow-y-auto py-2"
              >
                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={item.sender === "operator" ? "mr-6 self-start" : "ml-6 self-end text-right"}
                  >
                    <span className="text-xs text-muted">
                      {t[item.sender]} ·{" "}
                      {new Date(item.created_at).toLocaleTimeString(locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <p
                      className={
                        "m-0 rounded-2xl px-3 py-2 text-left whitespace-pre-wrap [overflow-wrap:anywhere] " +
                        (item.sender === "operator"
                          ? "rounded-tl-sm bg-(--guide-cream)"
                          : "rounded-tr-sm bg-(--guide-mint)")
                      }
                    >
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="mt-3 flex items-end gap-2 rounded-2xl border border-ink/20 bg-white p-2 focus-within:border-(--guide-accent)">
            <textarea
              rows={2}
              className="min-w-0 flex-1 resize-none px-1 text-base outline-none placeholder:text-muted"
              maxLength={messageLimit}
              required
              aria-label={t.placeholder}
              placeholder={t.placeholder}
              disabled={sending}
              value={draft}
              onChange={(e) => chat.edit(e.target.value)}
            />
            <button
              type="submit"
              disabled={sending || status !== "ready" || !draft.trim() || (first && !consent)}
              className="min-h-10 shrink-0 cursor-pointer rounded-full bg-(--guide-accent) px-3 text-sm text-white disabled:cursor-default disabled:bg-(--guide-mint) disabled:text-muted"
            >
              {sending ? "…" : t.send}
            </button>
          </div>
          {error && (
            <p role="alert" className="my-2 rounded-xl bg-(--guide-cream) p-2 text-sm text-[#755930]">
              {t[error]} <SupportEmailLink />
            </p>
          )}
        </form>
      )}
    </div>
  );
}
