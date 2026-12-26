"use client";

import Image from "next/image";
import appleLogo from "@/assets/library-ui/apple-logo-96.webp";
import Link from "next/link";
import { useEffect, useRef, type RefObject } from "react";

import book from "@/assets/daylight/library-book.webp";
import wave from "@/assets/daylight/library-wave.webp";
import { AppStoreQr } from "@/components/app-store-qr";
import { appStoreUrl } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { trackAppPromotion, trackLibraryQuestion } from "@/lib/gtag";
import { withLocale } from "@/lib/locale-path";
import "./library-guide.css";
import { useGuideCopy, topics, type Topic } from "./library-guide-copy";

import { useOperatorChat } from "./use-operator-chat";
import { useChatCopy } from "./chat-copy";

import { useIntentComponent } from "./use-intent-component";

const loadChat = () => import("./operator-chat").then(module => module.OperatorChat);
const siteTopics: readonly Topic[] = ["daylight"];

const icons = {
  find: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  save: <path d="M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z" />,
  log: <path d="m15 5 4 4M4 20l5-1L21 7a1.5 1.5 0 0 0 0-2l-2-2a1.5 1.5 0 0 0-2 0L5 15Z M14 20h7" />,
  daylight: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </>
  ),
  support: <path d="M21 12a9 9 0 0 1-12.5 8.3L3 21l1-5A9 9 0 1 1 21 12ZM8 12h.1m3.9 0h.1m3.9 0h.1" />,
  next: <path d="m9 6 6 6-6 6" />,
  back: <path d="M20 12H4m7-7-7 7 7 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
};

function Icon({ name, className = "size-5" }: { name: keyof typeof icons; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("shrink-0", className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

function AnswerAction({ topic, locale, onSearch }: { topic: Topic; locale: Locale; onSearch: () => void }) {
  const t = useGuideCopy();
  const style =
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-(--guide-accent) px-4 py-2 text-center text-sm font-semibold text-white hover:bg-ink";

  if (topic === "find") {
    return (
      <button type="button" className={style} onClick={onSearch}>
        <Icon name="find" className="size-4" />
        {t.search}
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <AppStoreQr locale={locale} />
      <a
        href={appStoreUrl(locale)}
        className={style}
        onClick={() => trackAppPromotion("library-guide", "store", locale)}
      >
        <Image src={appleLogo.src} alt="" width={22} height={22} className="brightness-0 invert" />
        {t.store}
      </a>
      <Link
        href={withLocale(locale, "/app")}
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
        onClick={() => trackAppPromotion("library-guide", "intro", locale)}
      >
        {t.intro}
      </Link>
    </div>
  );
}

type PanelProps = {
  locale: Locale;
  compact: boolean;
  inApp: boolean;
  dialog: RefObject<HTMLDialogElement | null>;
  topic: Topic | "chat" | "sent" | null;
  setTopic: (topic: Topic | "chat" | "sent" | null) => void;
};

export default function GuidePanel({ locale, compact, inApp, dialog, topic, setTopic }: PanelProps) {
  const t = useGuideCopy();
  const content = useRef<HTMLDivElement>(null);
  const { component: OperatorChat, intent, preload, failed } = useIntentComponent(loadChat);
  const chat = useOperatorChat(topic === "chat");
  const chatText = useChatCopy();

  useEffect(() => {
    if (topic === "sent") {
      const panel = dialog.current;
      const timer = window.setTimeout(() => panel?.close(), 2000);
      return () => window.clearTimeout(timer);
    }
    if (dialog.current?.open && content.current) {
      content.current.scrollTop = 0;
      content.current.focus({ preventScroll: true });
    }
  }, [dialog, topic]);

  function choose(question: Topic) {
    setTopic(question);
    trackLibraryQuestion(question, locale);
  }

  return (
    <div
      className={cn(
        "flex max-h-[inherit] flex-col leading-snug",
        locale === "ko" ? "text-lg break-keep max-[360px]:text-base" : "text-[0.95rem]",
      )}
    >
      <div
        className={cn(
          "library-guide-header",
          "relative flex shrink-0 flex-col justify-center gap-1 overflow-hidden pl-6",
          topic === "chat"
            ? "min-h-20 py-2 pr-14"
            : "min-h-32 max-[360px]:min-h-26 [@media(max-height:480px)]:min-h-20 py-5 pr-[38%]",
        )}
      >
        {topic === "sent" ? (
          <div role="status" aria-live="polite" className="flex flex-col items-start gap-2">
            <span className="rounded-full bg-[var(--village-tint)] px-3 py-1 text-sm font-semibold text-[var(--village-ink)]">
              <span aria-hidden="true">✓ </span>{chatText.sent}
            </span>
            <h2 className="m-0 text-[1.25em] font-semibold tracking-tight text-balance">{chatText.thanks}</h2>
          </div>
        ) : (
          <>
            <h2 className="m-0 text-[0.9em] font-semibold text-(color:--guide-accent)">{t.name}</h2>
            <p className="m-0 text-[1.38em] font-semibold tracking-tight text-balance">
              {topic === "chat" ? chatText.title : t.greeting}
            </p>
          </>
        )}
        {topic !== "chat" && (
          <Image
            src={wave}
            alt=""
            unoptimized
            loading="eager"
            className="absolute right-[7%] bottom-0 h-auto max-h-[90%] w-[30%] object-contain object-bottom"
          />
        )}
        <button
          type="button"
          aria-label={t.close}
          onClick={() => dialog.current?.close()}
          className="absolute top-0.5 right-0.5 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/50"
        >
          <Icon name="close" />
        </button>
      </div>
      <div
        ref={content}
        tabIndex={-1}
        className="library-scrollbar overflow-y-auto overscroll-contain outline-none"
      >
        {topic === "sent" ? null : topic === "chat" ? (
          <>
            {OperatorChat ? (
              <OperatorChat locale={locale} inApp={inApp} chat={chat} onSent={() => setTopic("sent")} />
            ) : failed ? (
              <button className="p-5" onClick={preload}>{chatText.retry}</button>
            ) : (
              <div className="p-5" role="status">{chatText.title}…</div>
            )}
            <button
              type="button"
              className="mt-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 border-t border-ink/10 text-[0.95em] hover:underline"
              onClick={() => setTopic(null)}
            >
              <Icon name="back" className="size-4" />
              {t.back}
            </button>
          </>
        ) : topic ? (
          <div className="flex flex-col items-start gap-4 px-5 pt-5 pb-2 max-[360px]:gap-3 max-[360px]:px-3">
            <p className="m-0 max-w-[92%] self-end rounded-2xl rounded-tr-sm bg-(--guide-mint) px-4 py-2.5">
              {t.questions[topic]}
            </p>
            <div className="flex items-start gap-2">
              <Image
                src={book}
                alt=""
                unoptimized
                className="size-10 shrink-0 rounded-full max-[360px]:size-8 bg-(--guide-mint) object-cover object-top"
              />
              <div className="flex min-w-0 flex-col items-start gap-3">
                <p className="m-0 rounded-2xl rounded-tl-sm bg-(--guide-cream) px-4 py-3 leading-relaxed">
                  {t.answers[topic]}
                </p>
                {(!inApp || topic === "find") && (
                  <AnswerAction
                    topic={topic}
                    locale={locale}
                    onSearch={() => {
                      dialog.current?.close();
                      const input = document.getElementById("library-search");
                      input?.focus({ preventScroll: true });
                      input?.scrollIntoView({ block: "center" });
                    }}
                  />
                )}
              </div>
            </div>
            <button
              type="button"
              className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 border-t border-ink/10 text-[0.95em] hover:underline"
              onClick={() => setTopic(null)}
            >
              <Icon name="back" className="size-4" />
              {t.back}
            </button>
          </div>
        ) : (
          <div className="px-3 pt-2 pb-3">
            {(compact ? siteTopics : topics).map((key) => (
              <button
                type="button"
                key={key}
                onClick={() => choose(key)}
                className="library-guide-choice"
              >
                <Icon name={key} />
                {t.questions[key]}
                <Icon name="next" className="ml-auto size-4" />
              </button>
            ))}
            <button
              type="button"
              {...intent}
              onClick={() => {
                preload();
                trackLibraryQuestion("feedback", locale);
                setTopic("chat");
              }}
              className={cn("library-guide-choice", "library-guide-feedback", "mt-1")}
            >
              <Icon name="support" className="size-5" />
              {!compact && chat.messages.length ? chatText.resume : chatText.title}
              <Icon name="next" className="ml-auto size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
