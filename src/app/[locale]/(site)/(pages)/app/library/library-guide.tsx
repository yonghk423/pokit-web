"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { yourdayFont } from "@/lib/yourday-font";
import { useEffect, useRef, useState } from "react";

import book from "@/assets/daylight/library-book.webp";
import wave from "@/assets/daylight/library-wave.webp";
import { AppStoreQr } from "@/components/app-store-qr";
import { appStoreUrl } from "@/config/site";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { trackAppPromotion, trackLibraryQuestion } from "@/lib/gtag";
import { withLocale } from "@/lib/locale-path";
import { isPokitAppContext } from "@/lib/pokit-bridge";
import styles from "./library-guide.module.css";
import { guideCopy, topics, type Topic } from "./library-guide-copy";

import { OperatorChat, useOperatorChat } from "./operator-chat";
import { chatCopy } from "./chat-copy";

const dismissedKey = "pokit:library-guide:dismissed";
type Hint = "waiting" | "general" | "book" | "dismissed";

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
  const t = guideCopy[locale];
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
        <Image src="/apple-logo.png" alt="" width={22} height={22} className="brightness-0 invert" />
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

// The library mounts its own instance so it can hide Nana during book previews.
export function SiteGuide({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  if (pathname.replace(/\/$/, "") === withLocale(locale, "/app/library")) return null;
  return <LibraryGuide locale={locale} previewOpen={false} compact />;
}

const siteTopics: readonly Topic[] = ["daylight"];

export function LibraryGuide({
  locale,
  previewOpen,
  compact = false,
}: {
  locale: Locale;
  previewOpen: boolean;
  compact?: boolean;
}) {
  const t = guideCopy[locale];
  const launcher = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [topic, setTopic] = useState<Topic | "chat" | null>(null);
  const [inApp, setInApp] = useState(false);
  const chat = useOperatorChat(!previewOpen && topic === "chat");
  const chatText = chatCopy[locale];

  useEffect(() => {
    const appContext =
      isPokitAppContext() ||
      document.documentElement.dataset.pokitApp === "1" ||
      new URLSearchParams(location.search).get("picker") === "1";
    setInApp(appContext);
    if (appContext || compact) {
      setHint("dismissed");
      return;
    }
    try {
      if (sessionStorage.getItem(dismissedKey)) {
        setHint("dismissed");
        return;
      }
    } catch {
      /* Storage may be disabled. */
    }
    setHint("waiting");
  }, [compact]);

  useEffect(() => {
    if (!hint || hint === "dismissed") return;
    if (previewOpen) {
      setHint("book");
      return;
    }
    if (hint !== "waiting") return;
    const timer = window.setTimeout(() => setHint("general"), 20_000);
    return () => window.clearTimeout(timer);
  }, [hint, previewOpen]);

  useEffect(() => {
    if (dialog.current?.open && content.current) {
      content.current.scrollTop = 0;
      content.current.focus({ preventScroll: true });
    }
  }, [topic]);

  function dismiss() {
    launcher.current?.focus({ preventScroll: true });
    setHint("dismissed");
    if (compact) return;
    try {
      sessionStorage.setItem(dismissedKey, "1");
    } catch {
      /* The in-memory dismissal still applies. */
    }
  }

  function choose(question: Topic) {
    setTopic(question);
    trackLibraryQuestion(question, locale);
  }

  function open(question?: Topic) {
    if (question) choose(question);
    dismiss();
    dialog.current?.showModal();
  }

  if (!hint || previewOpen) return null;

  return (
    <div
      data-library-guide=""
      data-paper={!compact || undefined}
      className={cn(
        styles.guide,
        locale === "ko" && yourdayFont.className,
        "fixed right-4 z-30 flex max-w-[calc(100vw-2rem)] items-center gap-3 sm:right-7",
        inApp
          ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
          : "bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-7",
      )}
    >
      {hint === "general" || hint === "book" ? (
        <div className={cn(styles.hint, "flex min-w-0 items-center rounded-2xl rounded-br-sm")}>
          <button
            type="button"
            className="min-h-11 cursor-pointer py-2 pl-4 text-left leading-snug hover:underline"
            onClick={() => open(hint === "book" ? "save" : undefined)}
          >
            {hint === "book" ? t.bookHint : t.hint}
          </button>
          <button
            type="button"
            className="grid size-10 shrink-0 cursor-pointer place-items-center text-ink/60 hover:text-ink"
            aria-label={t.dismiss}
            onClick={dismiss}
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
      ) : null}
      <button
        type="button"
        ref={launcher}
        aria-label={t.name}
        aria-haspopup="dialog"
        onClick={() => open()}
        className={cn(
          styles.launcher,
          "relative shrink-0 cursor-pointer rounded-full border-[3px] border-white motion-safe:hover:-translate-y-1",
          inApp && !compact ? "size-12" : "size-16 sm:size-[4.5rem]",
        )}
      >
        <Image src={book} alt="" unoptimized className="size-full rounded-full object-cover object-top" />
        <span
          aria-hidden="true"
          className="absolute -right-1 -bottom-0.5 grid h-[22px] w-7 place-items-center rounded-full rounded-bl-sm border-2 border-white bg-(--guide-accent)"
        >
          <svg viewBox="0 0 16 4" className="w-4 fill-white">
            <circle cx="2" cy="2" r="1.5" />
            <circle cx="8" cy="2" r="1.5" />
            <circle cx="14" cy="2" r="1.5" />
          </svg>
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-label={t.name}
        onClose={() => setTopic(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        data-webview={inApp || undefined}
        className={styles.panel}
      >
        <div
          className={cn(
            "flex max-h-[inherit] flex-col leading-snug",
            locale === "ko" ? "text-lg break-keep max-[360px]:text-base" : "text-[0.95rem]",
          )}
        >
          <div
            className={cn(
              styles.header,
              "relative flex shrink-0 flex-col justify-center gap-1 overflow-hidden pl-6",
              topic === "chat"
                ? "min-h-20 py-2 pr-14"
                : "min-h-32 max-[360px]:min-h-26 [@media(max-height:480px)]:min-h-20 py-5 pr-[38%]",
            )}
          >
            <h2 className="m-0 text-[0.9em] font-semibold text-(color:--guide-accent)">{t.name}</h2>
            <p className="m-0 text-[1.38em] font-semibold tracking-tight text-balance">
              {topic === "chat" ? chatText.title : t.greeting}
            </p>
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
            {topic === "chat" ? (
              <>
                <OperatorChat locale={locale} inApp={inApp} chat={chat} />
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
                    className={styles.choice}
                  >
                    <Icon name={key} />
                    {t.questions[key]}
                    <Icon name="next" className="ml-auto size-4" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    trackLibraryQuestion("feedback", locale);
                    setTopic("chat");
                  }}
                  className={cn(styles.choice, styles.feedback, "mt-1")}
                >
                  <Icon name="support" className="size-5" />
                  {!compact && chat.messages.length ? chatText.resume : chatText.title}
                  <Icon name="next" className="ml-auto size-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
