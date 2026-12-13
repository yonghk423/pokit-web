"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { PillButton } from "@/components/pill-button";
import {
  describePin,
  readUiPin,
  uiPinPath,
  uiPinSchema,
  type UiPin,
} from "@/lib/ai/ui-pin";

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

export function UiFeedback() {
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash);
  const shared = readUiPin(hash);
  const iframe = useRef<HTMLIFrameElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);
  const currentStory = useRef<unknown>(null);
  const [selected, setSelected] = useState<UiPin | null>(null);
  const [comment, setComment] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const pin = selected ?? shared;
  const locked = Boolean(busy || draft);
  const storyQuery =
    shared &&
    new URLSearchParams({
      id: shared.story,
      viewMode: "story",
      ...(shared.state ? { pinState: shared.state } : {}),
    });

  function previewWindow() {
    const outer = iframe.current;
    return shared
      ? outer?.contentWindow
      : outer?.contentDocument?.querySelector<HTMLIFrameElement>(
          "#storybook-preview-iframe",
        )?.contentWindow;
  }

  function command(type: string, value?: UiPin) {
    const preview = previewWindow();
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
        event.source !== previewWindow() ||
        event.data?.source !== "pokit-ui-pin"
      )
        return;
      switch (event.data.type) {
        case "ready":
          setReady(true);
          if (event.data.value !== currentStory.current) {
            currentStory.current = event.data.value;
            setSelecting(false);
          }
          if (pin && pin.story === event.data.value) command("restore", pin);
          break;
        case "restored":
          setStatus("공유한 요소에 핀을 표시했어요.");
          break;
        case "missing":
          setStatus(
            "예시가 달라져 핀을 다시 표시할 수 없어요. 아래에 원래 요소 이름을 표시했어요.",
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
          setStatus("핀을 찍었어요. 개선 의견을 적어 주세요.");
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
          ? "Storybook에서 고치고 싶은 요소를 먼저 선택해 주세요."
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
      className="flex min-h-dvh flex-col gap-3 bg-[color-mix(in_srgb,var(--color-brand)_30%,var(--color-paper))] p-3 text-ink sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <PillButton
            aria-pressed={selecting}
            disabled={locked || !ready}
            onClick={() => {
              const sent = command(selecting ? "cancel" : "select");
              setSelecting(false);
              if (!sent)
                setStatus(
                  "Storybook을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.",
                );
              if (selecting) setStatus("요소 선택을 취소했어요.");
            }}
          >
            {selecting ? "요소 선택 취소" : "UI 선택"}
          </PillButton>
        </div>
        {shared ? (
          <Link className="underline underline-offset-4" href="/ko/ai-infra">
            전체 Storybook 열기
          </Link>
        ) : (
          pin && (
            <a
              className="underline underline-offset-4"
              href={uiPinPath(pin)}
              target="_blank"
              rel="noreferrer"
            >
              핀 링크 열기 ↗
            </a>
          )
        )}
      </div>
      <div
        className="mx-auto w-full overflow-x-auto rounded-xl ring-1 ring-green/25"
        style={shared ? { maxWidth: shared.width } : undefined}
      >
        <iframe
          ref={iframe}
          title="POKIT Web Storybook"
          src={
            storyQuery
              ? "/storybook/iframe.html?" + storyQuery
              : "/storybook/index.html?path=/story/pokit-archive--browse"
          }
          className="mx-auto block h-[60dvh] min-h-80 w-full border-0"
          style={shared ? { width: shared.width } : undefined}
          onLoad={() => {
            if (shared) command("restore", shared);
          }}
        />
      </div>
      <form onSubmit={onSubmit} className="grid gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold" htmlFor="ui-feedback-comment">
            건의 내용
          </label>
          {pin && (
            <span className="rounded-full border border-green/30 bg-brand-soft/60 px-2.5 py-1 text-xs text-green">
              핀 1 · {describePin(pin)}
            </span>
          )}
        </div>
        <textarea
          id="ui-feedback-comment"
          ref={input}
          value={comment}
          maxLength={500}
          readOnly={locked}
          onChange={(event) => setComment(event.target.value)}
          onKeyDown={onEnter}
          placeholder="예: 모바일에서 검색 버튼을 누르기 쉽게 높이를 늘려 주세요."
          aria-describedby="ui-feedback-help"
          className="min-h-24 w-full resize-y rounded-xl border border-green/35 bg-brand-soft/40 px-4 py-3 text-base leading-7 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-green"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id="ui-feedback-help" className="text-sm text-muted">
            UI를 선택한 뒤 Enter로 정리 · Shift+Enter로 줄바꿈
          </p>
          <PillButton
            type="submit"
            disabled={!pin || !comment.trim() || locked}
          >
            {busy === "draft" ? "정리 중…" : "문서로 정리"}
          </PillButton>
        </div>
      </form>
      <p role="status" className="text-sm text-green">
        {status}
      </p>
      {draft && (
        <section
          className="grid gap-3 rounded-xl border border-green/30 bg-brand-soft/40 p-4"
          aria-labelledby="ui-confirmation"
        >
          <h2
            id="ui-confirmation"
            ref={confirmation}
            tabIndex={-1}
            className="font-semibold"
          >
            {draft.canSend
              ? "이 피드백 문서를 Slack으로 보낼까요?"
              : "피드백 문서 미리보기"}
          </h2>
          <div className="whitespace-pre-wrap break-words text-sm leading-7">
            {draft.document}
          </div>
          {pin && (
            <a
              className="w-fit text-sm text-green underline underline-offset-4"
              href={uiPinPath(pin)}
              target="_blank"
              rel="noreferrer"
            >
              전송할 핀 위치 확인 ↗
            </a>
          )}
          <p className="text-sm text-muted">
            {draft.canSend
              ? "정리본, 의견 원문, 핀 링크가 POKIT 웹 피드백 채널에 전달됩니다."
              : draft.formatted
                ? "이 환경에는 Slack 전송 설정이 필요해요."
                : "로컬 미리보기예요. AI와 Slack 키를 연결하면 전체 흐름을 사용할 수 있어요."}
          </p>
          <div className="flex flex-wrap gap-3">
            <PillButton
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
                disabled={Boolean(busy)}
                onClick={() => void submit("ui-send")}
              >
                {busy === "send" ? "등록 중…" : "Slack으로 보내기"}
              </PillButton>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
