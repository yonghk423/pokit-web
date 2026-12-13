"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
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

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function readHash() {
  return location.hash;
}
function serverHash() {
  return "";
}
const reviewThemeKey = "pokit-ai-infra-theme";
const reviewLayoutKey = "pokit-ai-infra-layout";
function subscribeTheme(callback: () => void) {
  window.addEventListener("pokit-review-preference", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("pokit-review-preference", callback);
    window.removeEventListener("storage", callback);
  };
}
function readTheme() {
  return localStorage.getItem(reviewThemeKey) === "dark";
}
function lightTheme() {
  return false;
}

function saveTheme(value: "dark" | "light") {
  localStorage.setItem(reviewThemeKey, value);
  window.dispatchEvent(new Event("pokit-review-preference"));
}

function rightLayout() {
  return localStorage.getItem(reviewLayoutKey) !== "below";
}

function defaultLayout() {
  return true;
}

export function UiFeedback() {
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash);
  const dark = useSyncExternalStore(subscribeTheme, readTheme, lightTheme);
  const right = useSyncExternalStore(
    subscribeTheme,
    rightLayout,
    defaultLayout,
  );
  const shared = readUiPin(hash);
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
    if (inFlight.current) return;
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

  return (
    <main
      lang="ko"
      data-theme={dark ? "dark" : "light"}
      className={styles.page}
    >
      <div className={styles.shell}>
        <header className={styles.masthead}>
          <div>
            <p className={"label-caps " + styles.kicker}>POKIT Web</p>
            <h1 lang="en">UI Feedback</h1>
            <p className={styles.description}>
              화면에서 개선할 부분을 선택하고 의견을 적어 주세요. AI가 정리한
              문서를 확인한 뒤 Slack으로 직접 보낼 수 있어요.
            </p>
          </div>
          <PillButton
            className={styles.action}
            onClick={() => saveTheme(dark ? "light" : "dark")}
          >
            {dark ? "라이트 모드" : "다크 모드"}
          </PillButton>
        </header>

        <div
          className={styles.workspace}
          data-layout={right ? "right" : "below"}
        >
          <section className={styles.viewer} aria-label="운영 화면 검토">
            <div className={styles.toolbar}>
              <nav aria-label="검토 화면" className={styles.navigation}>
                <PillButton
                  className={styles.option}
                  disabled={locked}
                  aria-pressed={(ready ? activePage : pageUrl) === "/ko"}
                  onClick={() => openPage("/ko")}
                >
                  메인 화면
                </PillButton>
                <PillButton
                  className={styles.option}
                  disabled={locked}
                  aria-pressed={
                    (ready ? activePage : pageUrl) === "/ko/articles"
                  }
                  onClick={() => openPage("/ko/articles")}
                >
                  모든 이야기
                </PillButton>
              </nav>
              <PillButton
                className={styles.option}
                aria-pressed={selecting}
                disabled={locked || !ready}
                onClick={() => {
                  const sent = command(selecting ? "cancel" : "select");
                  setSelecting(false);
                  if (!sent)
                    setStatus(
                      "웹 화면을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.",
                    );
                  if (selecting) setStatus("요소 선택을 취소했어요.");
                }}
              >
                {selecting ? "요소 선택 취소" : "UI 선택"}
              </PillButton>
            </div>
            <div
              ref={frameBounds}
              className={styles.frame}
              style={shared ? { maxWidth: shared.width } : undefined}
            >
              <iframe
                key={navigation.version}
                ref={iframe}
                title={storyQuery ? "POKIT Web Storybook" : "POKIT 운영 웹"}
                src={
                  storyQuery ? "/storybook/iframe.html?" + storyQuery : pageUrl
                }
                style={shared ? { width: shared.width } : undefined}
                onLoad={() => {
                  if (shared) command("restore", shared);
                }}
              />
            </div>
          </section>

          <div className={styles.panel}>
            <form onSubmit={onSubmit} className={styles.compose}>
              <h2>
                <label htmlFor="ui-feedback-comment">건의 내용</label>
              </h2>
              {pin && (
                <div className={styles.selection}>
                  <span aria-hidden="true" className={styles.pinNumber}>
                    1
                  </span>
                  <div className={styles.pinDetails}>
                    <p title={pin.label}>{pin.label}</p>
                    <small>
                      {"page" in pin ? pin.page + " · " : ""}
                      {pin.width}px
                    </small>
                  </div>
                  {!shared && (
                    <PillLink
                      className={styles.action}
                      href={uiPinPath(pin)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      핀 링크 열기
                    </PillLink>
                  )}
                </div>
              )}
              <textarea
                id="ui-feedback-comment"
                ref={input}
                value={comment}
                maxLength={500}
                readOnly={locked}
                onChange={(event) => setComment(event.target.value)}
                onKeyDown={onEnter}
                aria-describedby="ui-feedback-help"
              />
              <div className={styles.formActions}>
                <p id="ui-feedback-help">
                  {pin
                    ? "Enter로 정리 · Shift+Enter로 줄바꿈"
                    : "먼저 화면에서 건의할 요소를 선택하세요."}
                </p>
                <PillButton
                  className={styles.action}
                  type="submit"
                  disabled={!pin || !comment.trim() || locked}
                >
                  {busy === "draft" ? "정리 중…" : "문서로 정리"}
                </PillButton>
              </div>
            </form>
            <p role="status" className={styles.status}>
              {status}
            </p>
          </div>
          {draft && (
            <section
              className={styles.document}
              aria-labelledby="ui-confirmation"
            >
              <h2 id="ui-confirmation" ref={confirmation} tabIndex={-1}>
                {draft.canSend
                  ? "이 피드백 문서를 Slack으로 보낼까요?"
                  : "피드백 문서 미리보기"}
              </h2>
              <div
                className={styles.layoutChoice}
                role="group"
                aria-label="문서 위치"
              >
                <span className="label-caps">문서 위치</span>
                {(
                  [
                    { right: false, label: "아래" },
                    { right: true, label: "오른쪽" },
                  ] as const
                ).map((option) => (
                  <PillButton
                    key={option.label}
                    className={styles.option}
                    aria-pressed={right === option.right}
                    onClick={() => {
                      localStorage.setItem(
                        reviewLayoutKey,
                        option.right ? "right" : "below",
                      );
                      window.dispatchEvent(
                        new Event("pokit-review-preference"),
                      );
                      confirmation.current?.scrollIntoView({
                        block: "nearest",
                      });
                    }}
                  >
                    {option.label}
                  </PillButton>
                ))}
              </div>
              <div className={styles.documentBody}>{draft.document}</div>
              {pin && (
                <PillLink
                  className={styles.action}
                  href={uiPinPath(pin)}
                  target="_blank"
                  rel="noreferrer"
                >
                  전송할 핀 위치 확인
                </PillLink>
              )}
              <p className={styles.hint}>
                {draft.canSend
                  ? "정리본, 의견 원문, 핀 링크가 공개 Slack 채널 #pokit-web-feedback에 전달됩니다."
                  : draft.formatted
                    ? "이 환경에는 Slack 전송 설정이 필요해요."
                    : "로컬 미리보기예요. AI와 Slack 키를 연결하면 전체 흐름을 사용할 수 있어요."}
              </p>
              <div className={styles.formActions}>
                <PillButton
                  className={styles.action}
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setDraft(null);
                    setStatus("");
                    input.current?.focus();
                  }}
                >
                  의견 다시 편집
                </PillButton>
                {draft.canSend && (
                  <PillButton
                    className={styles.action}
                    disabled={Boolean(busy)}
                    onClick={() => void submit("ui-send")}
                  >
                    {busy === "send" ? "등록 중…" : "Slack으로 보내기"}
                  </PillButton>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
