"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { yourdayFont } from "@/lib/yourday-font";
import { useEffect, useRef, useState } from "react";

import book from "@/assets/daylight/library-book.webp";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { trackLibraryQuestion } from "@/lib/gtag";
import { withLocale } from "@/lib/locale-path";
import { isPokitAppContext } from "@/lib/pokit-bridge";
import styles from "./library-guide.module.css";
import type { Topic } from "./library-guide-copy";
import { useNanaMessages } from "@/i18n/nana-context";
import { useIntentComponent } from "./use-intent-component";

const loadPanel = () => import("./guide-panel").then(module => module.default);

const dismissedKey = "pokit:library-guide:dismissed";
type Hint = "waiting" | "general" | "book" | "dismissed";

// The library mounts its own instance so it can hide Nana during book previews.
export function SiteGuide({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  if (pathname.replace(/\/$/, "") === withLocale(locale, "/app/library")) return null;
  return <LibraryGuide locale={locale} previewOpen={false} compact />;
}

export function LibraryGuide({
  locale,
  previewOpen,
  compact = false,
}: {
  locale: Locale;
  previewOpen: boolean;
  compact?: boolean;
}) {
  const messages = useNanaMessages();
  const { component: GuidePanel, preload, intent, failed } = useIntentComponent(loadPanel);
  const [mounted, setMounted] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [topic, setTopic] = useState<Topic | "chat" | null>(null);
  const [inApp, setInApp] = useState(false);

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
    preload();
    setMounted(true);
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
            {...intent}
            onClick={() => open(hint === "book" ? "save" : undefined)}
          >
            {hint === "book" ? messages["이 책을 기억해 두고 싶으세요?"] : messages["서재 이용이 궁금하세요?"]}
          </button>
          <button
            type="button"
            className="grid size-10 shrink-0 cursor-pointer place-items-center text-ink/60 hover:text-ink"
            aria-label={messages["말풍선 닫기"]}
            onClick={dismiss}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      ) : null}
      <button
        type="button"
        {...intent}
        ref={launcher}
        aria-label={messages["Daylight 앱 사용 도우미"]}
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
        aria-label={messages["Daylight 앱 사용 도우미"]}
        onClose={() => setTopic(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        data-webview={inApp || undefined}
        className={styles.panel}
      >
        {mounted && (GuidePanel ? (
          <GuidePanel {...{ locale, compact, inApp, dialog, topic, setTopic }} />
        ) : (
          <div className="flex items-center gap-2 p-5">
            {failed ? (
              <button onClick={preload}>{messages["다시 연결"]}</button>
            ) : (
              <span role="status">{messages["Daylight 앱 사용 도우미"]}…</span>
            )}
            <button className="size-11" onClick={() => dialog.current?.close()} aria-label={messages["대화 닫기"]}>×</button>
          </div>
        ))}
      </dialog>
    </div>
  );
}
