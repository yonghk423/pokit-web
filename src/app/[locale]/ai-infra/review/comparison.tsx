"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ArchiveReview } from "@/lib/ai/archive-review";
import { readUiPin } from "@/lib/ai/ui-pin";
import { designPath, proposalParams } from "@/design-system/impact";
import {
  checks,
  checkNames,
  expectedState,
  inspectSearch,
  type Measurement,
  type Surface,
  type Targets,
} from "./inspect";
import styles from "./comparison.module.css";

const scenarios = {
  empty_query: "빈 검색창",
  filtered_search: "검색 필터",
  special_characters: "특수문자",
};
const surfaces = { live: "운영 화면", storybook: "Storybook" };
type Result = Measurement | "unavailable" | null;
type Props = ArchiveReview & { targets: Targets };

function useMeasurement(targets: Targets, surface: Surface) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [result, setResult] = useState<Result>(null);

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    const pin = readUiPin(
      new URL(targets[surface].feedback, location.origin).hash,
    );
    if (!pin) return;
    const context = "page" in pin ? pin.page : pin.story;
    let disconnect: (() => void) | undefined;
    let timer: number;
    const restore = () =>
      iframe.contentWindow?.postMessage(
        { source: "pokit-pin-host", type: "restore", value: pin },
        location.origin,
      );

    function ready(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === iframe?.contentWindow &&
        event.data?.source === "pokit-ui-pin" &&
        event.data.type === "ready" &&
        event.data.value === context
      )
        restore();
    }
    const observe = () => {
      disconnect?.();
      clearTimeout(timer);
      setResult(null);
      timer = window.setTimeout(() => setResult("unavailable"), 15000);
      const doc = iframe.contentDocument;
      if (!doc || !doc.body || doc.URL === "about:blank") return;
      let tick = 0;
      const measure = () => {
        const current = inspectSearch(doc, targets);
        if (!current) {
          setResult((previous) =>
            previous && previous !== "unavailable" ? "unavailable" : previous,
          );
          return;
        }
        clearTimeout(timer);
        setResult(current);
      };
      const schedule = () => {
        cancelAnimationFrame(tick);
        tick = requestAnimationFrame(measure);
      };
      const mutations = new MutationObserver(schedule);
      mutations.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href", "value", "for", "class"],
      });
      const resize = new ResizeObserver(schedule);
      resize.observe(doc.body);
      doc.addEventListener("input", schedule);
      doc.addEventListener("transitionend", schedule);
      const leave = () => setResult("unavailable");
      doc.defaultView?.addEventListener("pagehide", leave);
      disconnect = () => {
        cancelAnimationFrame(tick);
        mutations.disconnect();
        resize.disconnect();
        doc.removeEventListener("input", schedule);
        doc.removeEventListener("transitionend", schedule);
        doc.defaultView?.removeEventListener("pagehide", leave);
      };
      measure();
      restore();
    };
    iframe.addEventListener("load", observe);
    window.addEventListener("message", ready);
    observe();
    return () => {
      disconnect?.();
      clearTimeout(timer);
      iframe.removeEventListener("load", observe);
      window.removeEventListener("message", ready);
    };
  }, [surface, targets]);
  return { frame, result };
}

function value(input: string) {
  return input || "비어 있음";
}

function report(
  title: string,
  expected: Measurement,
  proposed: Measurement,
  live: Measurement,
  storybook: Measurement,
  url: string,
) {
  const rows = checkNames.map((key) => {
    const passed =
      expected[key] === live[key] && proposed[key] === storybook[key];
    // Keep edited search terms local, even when the report is shared.
    const display = (observed: string) =>
      key === "query" && observed !== expected.query
        ? "입력값 변경"
        : value(observed);
    return `- [${passed ? "x" : " "}] ${checks[key]} · 기준 ${value(expected[key])} / 운영 ${display(live[key])} / Storybook ${display(storybook[key])}`;
  });
  return [
    `## POKIT 매거진 검색 · ${title}`,
    new Date().toISOString(),
    ...rows,
    "시작 조건 다시 열기",
    url,
  ].join("\n");
}

function ReviewRun({ targets, viewportWidth, scenario }: Props) {
  const live = useMeasurement(targets, "live");
  const story = useMeasurement(targets, "storybook");
  const [notice, setNotice] = useState("");
  const expected = expectedState(targets, viewportWidth);
  const proposed = {
    ...expected,
    color: targets.proposal?.hex ?? expected.color,
  };
  const token = targets.proposal?.token ?? "button-surface";
  const a = live.result;
  const b = story.result;
  const failed = a === "unavailable" || b === "unavailable";
  const loaded = a && b && a !== "unavailable" && b !== "unavailable";
  const passed = loaded
    ? checkNames.filter(
        (key) => a[key] === expected[key] && b[key] === proposed[key],
      ).length
    : 0;
  const allPass = loaded && passed === checkNames.length;
  async function copyReport() {
    if (!loaded) return;
    try {
      await navigator.clipboard.writeText(
        report(
          scenarios[scenario] + " · " + token + " → " + proposed.color,
          expected,
          proposed,
          a,
          b,
          location.origin + targets.comparisonPath,
        ),
      );
      setNotice("검사 결과와 시작 링크를 복사했습니다.");
    } catch {
      setNotice("브라우저의 클립보드 권한을 확인해 주세요.");
    }
  }
  return (
    <div className={styles.workspace}>
      <div className={styles.previews}>
        {(["live", "storybook"] as const).map((surface) => (
          <section key={surface} className={styles.preview}>
            <header>
              <h2>
                <i data-surface={surface} />
                {surfaces[surface]}
              </h2>
              <a
                href={targets[surface].feedback}
                target="_blank"
                rel="noreferrer"
                aria-label={surfaces[surface] + " 시작 위치에 피드백 남기기"}
              >
                핀 피드백 ↗
              </a>
            </header>
            <div className={styles.canvas}>
              <iframe
                title={surfaces[surface] + " 검색 미리보기"}
                ref={surface === "live" ? live.frame : story.frame}
                src={targets[surface].src}
                width={viewportWidth}
                style={{ width: viewportWidth }}
              />
            </div>
          </section>
        ))}
      </div>
      <aside className={styles.results} aria-label="실시간 검사">
        <header>
          <h2>실시간 검사</h2>
          <strong
            role="status"
            data-status={
              allPass ? "pass" : failed || loaded ? "fail" : "waiting"
            }
          >
            {failed
              ? "연결 확인"
              : loaded
                ? `${passed} / ${checkNames.length} 통과`
                : "측정 중…"}
          </strong>
        </header>
        <div className={styles.color}>
          <code>--color-{token}</code>
          <p>
            <i style={{ background: expected.color }} />
            {expected.color} → <i style={{ background: proposed.color }} />
            {proposed.color}
          </p>
        </div>
        {failed && (
          <p className={styles.error}>
            검색창을 읽을 수 없습니다. 다시 실행해 주세요.
          </p>
        )}
        {checkNames.map((key) => {
          const ok =
            loaded && a[key] === expected[key] && b[key] === proposed[key];
          return (
            <details
              key={key}
              data-check={key}
              data-result={loaded ? (ok ? "pass" : "fail") : "pending"}
            >
              <summary>
                <span aria-label={loaded ? (ok ? "통과" : "불일치") : "대기"}>
                  {loaded ? (ok ? "✓" : "!") : "·"}
                </span>
                {checks[key]}
                <small>
                  {loaded ? (ok ? value(proposed[key]) : "불일치") : "—"}
                </small>
              </summary>
              <dl>
                <dt>기준</dt>
                <dd>{value(expected[key])}</dd>
                {key === "color" && (
                  <>
                    <dt>변경안</dt>
                    <dd>{proposed.color}</dd>
                  </>
                )}
                <dt>운영 화면</dt>
                <dd>{loaded ? value(a[key]) : "—"}</dd>
                <dt>Storybook</dt>
                <dd>{loaded ? value(b[key]) : "—"}</dd>
              </dl>
            </details>
          );
        })}
        <p className={styles.hint}>
          한쪽 검색어를 바꿔 보세요. 항목을 펼치면 기준값과 각 화면의 측정값을
          확인할 수 있어요.
        </p>
        <button
          className={styles.primary}
          disabled={!loaded}
          onClick={copyReport}
        >
          검사 리포트 복사
        </button>
        <p className={styles.note} role="status">
          {notice || "직접 입력한 검색어는 리포트에서 제외됩니다."}
        </p>
      </aside>
    </div>
  );
}

export function Comparison(props: Props) {
  const { viewportWidth, scenario, targets } = props;
  const proposal = targets.proposal;
  const [run, setRun] = useState(0);
  const [share, setShare] = useState("");
  const widths = [
    ...new Set([320, 390, 560, 768, 1024, 1440, viewportWidth]),
  ].sort((a, b) => a - b);
  async function copyLink() {
    const url = location.origin + targets.comparisonPath;
    try {
      await navigator.clipboard.writeText(url);
      setShare("링크 복사 완료");
      window.setTimeout(() => setShare(""), 2200);
    } catch {
      setShare(url);
    }
  }

  return (
    <main lang="ko" className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.brand}>
          <span aria-hidden="true" />
          POKIT <b>/</b> Web Brief
        </div>
        <nav>
          <a
            href={
              proposal
                ? designPath(proposal.token, proposal.hex)
                : "/ko/ai-infra/design-system"
            }
          >
            디자인 시스템 ↗
          </a>
          <button onClick={copyLink} aria-live="polite">
            {share && !share.startsWith("http") ? share : "시작 링크 복사"}
          </button>
        </nav>
      </header>
      {share.startsWith("http") && (
        <input
          className={styles.share}
          aria-label="공유 링크"
          value={share}
          readOnly
          onFocus={(event) => event.target.select()}
        />
      )}
      <div className={styles.tools}>
        <h1>매거진 검색 비교</h1>
        <div className={styles.options}>
          <nav aria-label="검토 시나리오">
            {Object.entries(scenarios).map(([key, label]) => (
              <Link
                key={key}
                href={
                  `?scenario=${key}&width=${viewportWidth}` +
                  (proposal ? "&" + proposalParams(proposal) : "")
                }
                prefetch={false}
                aria-current={scenario === key ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <form action="/ko/ai-infra/review">
            <input type="hidden" name="scenario" value={scenario} />
            {proposal && (
              <>
                <input type="hidden" name="token" value={proposal.token} />
                <input type="hidden" name="hex" value={proposal.hex.slice(1)} />
              </>
            )}
            <select
              name="width"
              aria-label="미리보기 너비"
              defaultValue={viewportWidth}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
            >
              {widths.map((width) => (
                <option value={width} key={width}>
                  {width} px
                </option>
              ))}
            </select>
          </form>
          <button onClick={() => setRun(run + 1)}>
            <span aria-hidden="true">↻</span> 다시 실행
          </button>
        </div>
      </div>
      <ReviewRun {...props} key={run} />
      <footer>
        운영 화면은 발행된 글을, Storybook은 예시 글을 사용합니다. 검사 대상은
        검색 폼입니다.
      </footer>
    </main>
  );
}
