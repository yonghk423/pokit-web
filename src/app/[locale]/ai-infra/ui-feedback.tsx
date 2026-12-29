"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, FormEvent, KeyboardEvent } from "react";
import { PillLink } from "@/components/pill-button";
import { readUiPin, uiPinPath, uiPinSchema, type UiPin } from "@/lib/ai/ui-pin";

import styles from "./ui-feedback.module.css";

type Draft = {
  document: string;
  canSend: boolean;
  formatted: boolean;
  id: string;
  expires: number;
  signature: string | null;
};

const icons = {
  cancel: "M5 5l14 14M19 5 5 19",
  external: "M5 19 19 5M6 5h13v13",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  enter: "M20 5v10H4m5-5-5 5 5 5",
  send: "M3 12h18m-7-7 7 7-7 7",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function readHash() {
  return location.hash;
}
function serverHash() {
  return null;
}
const reviewLayoutKey = "pokit-ai-infra-layout";
function subscribeLayout(callback: () => void) {
  window.addEventListener("pokit-review-preference", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("pokit-review-preference", callback);
    window.removeEventListener("storage", callback);
  };
}

function rightLayout() {
  return localStorage.getItem(reviewLayoutKey) !== "below";
}

function defaultLayout() {
  return true;
}

const defaultSplit = 70;
const minSplit = 40;
const maxSplit = 80;

export function UiFeedback() {
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash);
  const right = useSyncExternalStore(
    subscribeLayout,
    rightLayout,
    defaultLayout,
  );
  const shared = hash === null ? null : readUiPin(hash);
  const iframe = useRef<HTMLIFrameElement>(null);
  const frameBounds = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);
  const [activePage, setActivePage] = useState<string | null>(null);
  const [selected, setSelected] = useState<UiPin | null>(null);
  const [comment, setComment] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [split, setSplit] = useState(defaultSplit);
  function resize(value: number) {
    setSplit(Math.min(maxSplit, Math.max(minSplit, value)));
  }
  const [navigation, setNavigation] = useState({ page: "/ko", version: 0 });
  const pin = selected ?? shared;
  const locked = Boolean(busy || draft);
  const storyQuery =
    shared &&
    "story" in shared &&
    new URLSearchParams({
      id: shared.story,
      viewMode: "story",
      ...(shared.state ? { pinState: shared.state } : {}),
    });

  const pageUrl =
    shared && "page" in shared
      ? shared.page + (shared.state ? "?" + shared.state : "")
      : navigation.page;
  const pagePath = pageUrl.split("?")[0];
  const currentPage = ready && activePage ? activePage : pagePath;
  const pinnedWidth =
    pin && "page" in pin && pin.page === currentPage ? pin.width : undefined;
  const frameUrl = storyQuery
    ? "/storybook/iframe.html?" + storyQuery
    : pageUrl;
  const screenUrl =
    !storyQuery &&
    /^\/(ko|en|ja|zh-TW)(?:\/|$)/.test(currentPage) &&
    currentPage !== pagePath
      ? currentPage
      : frameUrl;
  const screenName = storyQuery
    ? "Storybook"
    : currentPage === "/ko"
      ? "메인 화면"
      : currentPage === "/ko/articles"
        ? "모든 이야기"
        : currentPage;

  function toggleSelection() {
    if (!command(selecting ? "cancel" : "select")) {
      setStatus("웹 화면을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.");
      return;
    }
    if (selecting) {
      setSelecting(false);
      setStatus("요소 선택을 취소했어요.");
    } else {
      frameBounds.current?.scrollIntoView({ block: "nearest" });
    }
  }

  function openPage(page: string) {
    setSelecting(false);
    setReady(false);
    setStatus("");
    if (shared) {
      if (comment.trim() && !selected) setSelected(shared);
      history.replaceState(history.state, "", location.pathname);
      window.dispatchEvent(new Event("hashchange"));
    }
    setNavigation((previous) => ({ page, version: previous.version + 1 }));
  }

  function command(type: string, value?: UiPin) {
    const preview = iframe.current?.contentWindow;
    if (!preview) return false;
    preview.postMessage(
      { source: "pokit-pin-host", type, value },
      location.origin,
    );
    return true;
  }

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== iframe.current?.contentWindow ||
        event.data?.source !== "pokit-ui-pin"
      )
        return;
      switch (event.data.type) {
        case "ready":
          setReady(true);
          if (
            typeof event.data.value === "string" &&
            event.data.value !== activePage
          ) {
            setActivePage(event.data.value);
            setSelecting(false);
          }
          if (
            pin &&
            ("story" in pin ? pin.story : pin.page) === event.data.value
          )
            command("restore", pin);
          break;
        case "restored":
          if (typeof event.data.value === "number" && frameBounds.current) {
            const frame = frameBounds.current;
            if (event.data.value > frame.scrollLeft + frame.clientWidth - 32)
              frame.scrollLeft = Math.max(
                0,
                event.data.value - frame.clientWidth / 2,
              );
          }
          setStatus("공유한 요소에 핀을 표시했어요.");
          break;
        case "missing":
          setStatus(
            "화면이 달라져 핀을 다시 표시할 수 없어요. 건의 내용에서 원래 요소 이름을 확인할 수 있어요.",
          );
          break;
        case "docs":
          setSelecting(false);
          setStatus(
            "Docs에서 ‘예시 열기’를 누르거나 사이드바에서 개별 예시를 열어 주세요.",
          );
          break;
        case "selecting":
          setSelecting(true);
          setStatus(
            "화면에서 요소를 클릭하세요. 키보드로는 Tab으로 이동한 뒤 Enter를 누르세요.",
          );
          break;
        case "cancel":
          setSelecting(false);
          setStatus("요소 선택을 취소했어요.");
          break;
        case "unsupported":
          setStatus(
            "이 요소는 위치를 기록하기 어려워요. 가까운 제목이나 버튼을 선택해 주세요.",
          );
          break;
        case "picked": {
          const result = uiPinSchema.safeParse(event.data.value);
          if (!result.success) return;
          setSelecting(false);
          setSelected(result.data);
          setStatus("");
          input.current?.focus();
          break;
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

  useEffect(() => {
    if (draft) confirmation.current?.focus();
  }, [draft]);

  async function submit(action: "ui-draft" | "ui-send") {
    if (inFlight.current || selecting) return;
    if (!pin || !comment.trim()) {
      setStatus(
        !pin
          ? "운영 화면에서 고치고 싶은 요소를 먼저 선택해 주세요."
          : "개선 의견을 적어 주세요.",
      );
      return;
    }
    if (action === "ui-send" && !draft?.signature) return;
    inFlight.current = true;
    setBusy(action === "ui-draft" ? "draft" : "send");
    setStatus("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          pin,
          comment,
          ...(action === "ui-send" && draft
            ? {
                id: draft.id,
                document: draft.document,
                expires: draft.expires,
                signature: draft.signature,
              }
            : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "요청을 처리하지 못했어요.");
      if (action === "ui-draft") {
        setDraft(result);
      } else {
        setStatus(
          "전송 대기열에 등록했어요. n8n이 다음 실행 때 Slack으로 보냅니다.",
        );
        setDraft(null);
        setComment("");
      }
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.",
      );
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  function onEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      event.nativeEvent.keyCode === 229
    )
      return;
    event.preventDefault();
    if (!locked) void submit("ui-draft");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!locked) void submit("ui-draft");
  }

  if (storyQuery && process.env.NEXT_PUBLIC_LOCAL_STORYBOOK !== "1") {
    return (
      <main lang="ko" className="mx-auto max-w-xl px-6 py-20">
        <p>이 Storybook 미리보기는 공개가 종료되었습니다.</p>
        <PillLink className="mt-4" href="/ko/ai-infra">운영 화면으로 이동</PillLink>
      </main>
    );
  }

  return (
    <main
      lang="ko"
      data-theme="dark"
      data-layout={draft ? (right ? "right" : "below") : "compose"}
      className={styles.page}
      style={{ "--panel-width": 100 - split + "%" } as CSSProperties}
    >
      <section
        id="review-viewer"
        className={styles.viewer}
        aria-label="운영 화면 검토"
      >
        <header className={styles.toolbar}>
          <nav aria-label="검토 화면" className={styles.navigation}>
            <button
              type="button"
              disabled={locked}
              aria-pressed={!storyQuery && currentPage === "/ko"}
              onClick={() => openPage("/ko")}
            >
              메인 화면
            </button>
            <button
              type="button"
              disabled={locked}
              aria-pressed={!storyQuery && currentPage === "/ko/articles"}
              onClick={() => openPage("/ko/articles")}
            >
              모든 이야기
            </button>
          </nav>
        </header>
        <div
          ref={frameBounds}
          className={styles.frame}
          style={shared ? { maxWidth: shared.width } : undefined}
        >
          <iframe
            key={navigation.version}
            ref={iframe}
            title={storyQuery ? "POKIT Web Storybook" : "POKIT 운영 웹"}
            src={hash === null ? undefined : frameUrl}
            className={shared ? undefined : styles.livePreview}
            style={shared ? { width: shared.width } : { minWidth: pinnedWidth }}
            onLoad={() => {
              if (shared) command("restore", shared);
            }}
          />
        </div>
      </section>

      <div
        role="separator"
        tabIndex={0}
        className={styles.divider}
        aria-controls="review-viewer"
        aria-label="미리보기 너비"
        aria-orientation="vertical"
        aria-valuenow={Math.round(split)}
        aria-valuemin={minSplit}
        aria-valuemax={maxSplit}
        aria-valuetext={Math.round(split) + "%"}
        title="좌우로 드래그해 너비 조절 · 두 번 클릭해 초기화"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const bounds =
            event.currentTarget.parentElement!.getBoundingClientRect();
          resize(((event.clientX - bounds.left) / bounds.width) * 100);
        }}
        onDoubleClick={() => setSplit(defaultSplit)}
        onKeyDown={(event) => {
          switch (event.key) {
            case "ArrowLeft":
              resize(split - 2);
              break;
            case "ArrowRight":
              resize(split + 2);
              break;
            case "Home":
              resize(minSplit);
              break;
            case "End":
              resize(maxSplit);
              break;
            case "Enter":
              setSplit(defaultSplit);
              break;
            default:
              return;
          }
          event.preventDefault();
        }}
      />

      <div className={styles.panel}>
        <header className={styles.intro}>
          <p lang="en">
            POKIT Web <span>/</span> AI Infra
          </p>
          <h1 lang="en">UI Feedback</h1>
          {!draft && (
            <p className={styles.description}>
              화면에서 UI를 선택하고 개선 의견을 남겨 주세요. AI가 정리한 문서를
              확인한 뒤 Slack으로 보낼 수 있어요.
            </p>
          )}
        </header>
        {!draft && (
          <div className={styles.row}>
            <span>검토 화면</span>
            <a
              href={screenUrl}
              target="_blank"
              rel="noreferrer"
              title="새 탭에서 열기"
            >
              <span>{screenName}</span>
              <Icon name="external" />
            </a>
          </div>
        )}
        <div className={styles.row}>
          {pin ? (
            <a
              className={styles.pinDetails}
              href={uiPinPath(pin)}
              target="_blank"
              rel="noreferrer"
              aria-label={pin.label + " 핀 링크 열기"}
              title={pin.label + " · 핀 링크 열기"}
            >
              <span className={styles.pinNumber} aria-hidden="true">
                1
              </span>
              <div>
                <p>{pin.label}</p>
                <small>
                  {"page" in pin ? pin.page : pin.preview ? pin.preview.token + " " + pin.preview.hex : pin.story} · {pin.width}px
                </small>
              </div>
              <Icon name="external" />
            </a>
          ) : (
            <span>선택한 요소</span>
          )}
          {!draft && (
            <button
              type="button"
              disabled={!ready || locked}
              onClick={toggleSelection}
            >
              {selecting ? "선택 취소" : pin ? "UI 다시 선택" : "UI 선택"}
              <Icon name={selecting ? "cancel" : "pin"} />
            </button>
          )}
        </div>
        <form onSubmit={onSubmit} className={styles.compose}>
          <div className={styles.fieldHeader}>
            <label htmlFor="ui-feedback-comment">건의 내용</label>
            <span>{comment.length} / 500</span>
          </div>
          <textarea
            id="ui-feedback-comment"
            ref={input}
            value={comment}
            maxLength={500}
            readOnly={locked}
            placeholder="어떤 점을 어떻게 개선하면 좋을까요?"
            onChange={(event) => setComment(event.target.value)}
            onKeyDown={onEnter}
            aria-describedby={draft ? undefined : "ui-feedback-help"}
          />
          <p role="status" className={styles.status}>
            {status}
          </p>
          {!draft && (
            <>
              <p className={styles.hint} id="ui-feedback-help">
                Enter로 정리 · Shift + Enter로 줄바꿈
              </p>
              <button
                className={styles.primary}
                type="submit"
                disabled={!pin || !comment.trim() || locked || selecting}
              >
                {busy === "draft" ? "정리 중…" : "문서로 정리"}
                <Icon name="enter" />
              </button>
            </>
          )}
        </form>
      </div>

      {draft && (
        <section className={styles.document} aria-labelledby="ui-confirmation">
          <div
            className={styles.layoutChoice}
            role="group"
            aria-label="문서 위치"
          >
            <span>문서 위치</span>
            {(
              [
                { right: false, label: "아래" },
                { right: true, label: "오른쪽" },
              ] as const
            ).map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={right === option.right}
                onClick={() => {
                  localStorage.setItem(
                    reviewLayoutKey,
                    option.right ? "right" : "below",
                  );
                  window.dispatchEvent(new Event("pokit-review-preference"));
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <h2 id="ui-confirmation" ref={confirmation} tabIndex={-1}>
            {draft.canSend
              ? "이 피드백 문서를 Slack으로 보낼까요?"
              : "피드백 문서 미리보기"}
          </h2>
          <div className={styles.documentBody}>{draft.document}</div>
          {pin && (
            <a href={uiPinPath(pin)} target="_blank" rel="noreferrer">
              전송할 핀 위치 확인 <Icon name="external" />
            </a>
          )}
          <p className={styles.hint}>
            {draft.canSend
              ? "정리본, 의견 원문, 핀 링크가 공개 Slack 채널 #pokit-web-feedback에 전달됩니다."
              : draft.formatted
                ? "이 환경에는 Slack 전송 설정이 필요해요."
                : "로컬 미리보기예요. AI와 Slack 키를 연결하면 전체 흐름을 사용할 수 있어요."}
          </p>
          <div className={styles.formActions}>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => {
                setDraft(null);
                setStatus("");
                input.current?.focus();
              }}
            >
              의견 다시 편집
            </button>
            {draft.canSend && (
              <button
                className={styles.primary}
                type="button"
                disabled={Boolean(busy)}
                onClick={() => void submit("ui-send")}
              >
                {busy === "send" ? "등록 중…" : "Slack으로 보내기"}
                <Icon name="send" />
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
