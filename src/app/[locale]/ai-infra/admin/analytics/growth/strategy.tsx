import { useState } from "react";
import { scaleLinear, scaleSqrt } from "d3-scale";
import { PillButton, PillLink } from "@/components/pill-button";
import {
  answerQuestion,
  tactics,
  type Plan,
} from "@/lib/analytics/growth/strategy";
import { percent, type Growth } from "@/lib/analytics/growth/model";
import s from "./strategy.module.css";
function Gaps({ plan }: { plan: Plan }) {
  const list = plan.opportunities;
  const [index, choose] = useState(plan.decision.choice);
  const item = list[index];
  if (!item) return <p>5회 이상 노출된 검색어를 기다리고 있어요.</p>;
  const x = scaleLinear()
    .domain([1, Math.max(2, ...list.map((o) => o.position!))])
    .nice()
    .range([30, 320]);
  const y = scaleLinear()
    .domain([0, Math.max(1, ...list.map((o) => percent(o)!))])
    .nice()
    .range([130, 19]);
  const r = scaleSqrt()
    .domain([0, Math.max(...list.map((o) => o.impressions))])
    .range([3, 14]);
  return (
    <>
      <svg
        viewBox="0 0 350 158"
        role="group"
        aria-label="검색어별 순위, 클릭률과 노출"
      >
        {y.ticks(3).map((t) => (
          <g key={t}>
            <line x1="30" x2="325" y1={y(t)} y2={y(t)} stroke="var(--edge)" />
            <text x="26" y={y(t) + 3} textAnchor="end">
              {t}%
            </text>
          </g>
        ))}
        {x.ticks(5).map((t) => (
          <text key={t} x={x(t)} y="156" textAnchor="middle">
            {t}위
          </text>
        ))}
        {list.map((o, i) => (
          <circle
            key={i}
            role="button"
            tabIndex={0}
            aria-label={o.label}
            aria-pressed={i === index}
            onClick={() => choose(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                choose(i);
              }
            }}
            cx={x(o.position!)}
            cy={y(percent(o)!)}
            r={r(o.impressions)}
            fill={
              i === index
                ? "var(--color-village-terracotta)"
                : "var(--color-library-focus)"
            }
            fillOpacity={i === index ? 1 : 0.45}
            stroke="var(--surface)"
          >
            <title>
              {o.label} · {o.impressions}회 노출
            </title>
          </circle>
        ))}
      </svg>
      <select
        aria-label="검색 기회 선택"
        value={index}
        onChange={(e) => choose(+e.target.value)}
      >
        {list.map((o, i) => (
          <option key={i} value={i}>
            {o.label}
            {i === plan.decision.choice ? " · 우선 후보" : ""}
          </option>
        ))}
      </select>
      <p>
        노출 {item.impressions} · 클릭 {item.clicks} · 클릭률{" "}
        {percent(item)?.toFixed(2)}% · {item.position?.toFixed(1)}위
      </p>
    </>
  );
}
function Funnel({ plan: p }: { plan: Plan }) {
  const nums = [
    p.month.now?.impressions,
    p.month.now?.clicks,
    p.traffic.visits,
    p.traffic.store,
  ];
  const names = [
    "검색 노출",
    "검색 클릭",
    "자연 검색 세션",
    "스토어 이동 세션",
  ];
  const width = scaleSqrt()
    .domain([0, Math.max(1, ...nums.map((n) => n ?? 0))])
    .range([0, 190]);
  return (
    <>
      <svg
        viewBox="0 0 350 158"
        role="img"
        aria-label={names
          .map((k, i) => k + " " + (nums[i] ?? "미측정"))
          .join(", ")}
      >
        {nums.map((n, i) => (
          <g key={i} transform={"translate(0 " + (i * 39 + 5) + ")"}>
            <text x={0} y={19}>
              {names[i]}
            </text>
            <rect
              x={202 - width(n ?? 0) / 2}
              y={1}
              width={width(n ?? 0)}
              height={28}
              rx={5}
              fill={
                i < 2 ? "var(--color-library-focus)" : "var(--color-indigo)"
              }
            />
            <text x={349} y={19} textAnchor="end">
              {n ?? "미측정"}
            </text>
          </g>
        ))}
      </svg>
      <small>
        막대 길이는 제곱근 척도예요. 검색은 Search Console, 세션은 GA4 기준이라
        단계별 인원과 다를 수 있어요.
      </small>
      <p>
        {p.traffic.store == null
          ? "App Store 전용 클릭 기록이 없어요."
          : (p.traffic.event === "outbound" ? "외부 링크" : "전용 클릭") +
            " 이벤트 기준 · 설치 수는 측정하지 않아요."}
      </p>
    </>
  );
}
function receipt(v: string | undefined) {
  return v === "applied"
    ? "반영 보고"
    : v === "skipped"
      ? "보류"
      : v === "read"
        ? "전략 수신"
        : "수신 대기";
}
export function Strategy({
  data,
  select,
}: {
  data: Growth;
  select: (date: string) => void;
}) {
  const plans = data.plans ?? [];
  const [date, set] = useState(""),
    [q, ask] = useState(""),
    [answer, show] = useState("");
  const p = plans.find((v) => v.date === date) ?? plans[0];
  if (!p) return <p>첫 AI 성과 평가를 기다리고 있어요.</p>;
  const d = p.decision,
    keyword = p.opportunities[d.choice]?.label;
  const execution = data.work.find((w) => w.date === p.target);
  return (
    <section aria-label="AI 성과 평가" className={s.root}>
      <div className={s.header}>
        <h3>{p.mode === "ai" ? "AI" : "규칙 기반"} 성과 평가와 다음 전략</h3>
        <select
          aria-label="전략 이력"
          value={p.date}
          onChange={(e) => {
            set(e.target.value);
            show("");
          }}
        >
          {plans.map((plan) => (
            <option key={plan.date} value={plan.date}>
              {plan.date} · {tactics[plan.decision.tactic]}
            </option>
          ))}
        </select>
      </div>
      <div className={s.hero}>
        <small>{p.target} 아침 우선순위</small>
        <h3>
          {tactics[d.tactic]}
          {keyword ? " · " + keyword : ""}
        </h3>
        <p>{d.assessment}</p>
        <p>{d.change}</p>
      </div>
      <div className={s.flow}>
        {[
          ["발견", p.alerts.join(" · ") || "설정 기준을 넘은 알림 없음"],
          ["분석", "가설 · " + d.hypothesis],
          [
            "실행",
            execution?.runs?.join(" · ") || p.target + " 아침 작업 대기",
          ],
          [
            "검증",
            p.evidence.filter((v) => v.verdict.startsWith("클릭")).length +
              "건 비교 가능 · " +
              p.evidence.length +
              "건 검토",
          ],
        ].map(([name, value], i) => (
          <div key={name}>
            <b>
              0{i + 1}　{name}
            </b>
            <p>{value}</p>
          </div>
        ))}
      </div>
      <div className={s.charts}>
        <div>
          <h3>검색 기회 · 28일</h3>
          <small>원의 크기는 노출, 높이는 클릭률이에요.</small>
          <Gaps key={p.date} plan={p} />
        </div>
        <div>
          <h3>Google 검색에서 App Store까지</h3>
          <small>{p.end}까지 28일 · 클릭과 세션은 별도 집계</small>
          <Funnel plan={p} />
        </div>
      </div>
      <h3>{p.target} 아침 작업 검증</h3>
      <small>
        AI 지시와 MCP 보고를 원본 기록과 대조해요. 일치는 표시된 기준에 한하며,
        수정 주체나 성과의 원인을 증명하지 않아요.
      </small>
      {(["seo", "geo", "extra"] as const).map((job, i) => {
        const report = data.receipts?.["receipt-" + job + ":" + p.target];
        const audit = data.audits?.["audit-" + job + ":" + p.target];
        const state = audit?.result;
        const label = state
          ? {
              confirmed: "기준 일치",
              partial: "부분 확인",
              different: "불일치",
              unknown: "확인 불가",
            }[state]
          : report === "read"
            ? "검증 중"
            : report ||
                execution?.runs?.some((v) =>
                  v.startsWith(["SEO", "GEO", "ChatGPT"][i]),
                )
              ? "검증 기록 없음"
              : "실행 대기";
        return (
          <article className={s.audit} key={job}>
            <div>
              <b>{["SEO", "GEO", "ChatGPT"][i]}</b>
              <small>MCP · {receipt(report)}</small>
              <strong data-state={state}>{label}</strong>
            </div>
            <p>{d[job]}</p>
            <small>
              검증 기준 ·{" "}
              {audit?.rule ??
                [
                  keyword
                    ? keyword + " 검색어와 유입 페이지"
                    : "검색어와 유입 페이지",
                  tactics[d.tactic],
                  "고정 7문항과 추천·인용 기록",
                ][i]}
            </small>
            {audit && (
              <>
                <ul>
                  {audit.facts.map((v, j) => (
                    <li key={j}>{v}</li>
                  ))}
                </ul>
                {audit.links?.map((slug, k) => (
                  <PillLink
                    key={slug}
                    href={"/ko/articles/" + slug}
                    target="_blank"
                    rel="noopener"
                  >
                    가이드 {k + 1} ↗
                  </PillLink>
                ))}
              </>
            )}
          </article>
        );
      })}
      <p>콘텐츠 후보 · {d.topic}</p>
      <details open>
        <summary>주간 전략 보고서 · 최근 7일 리포트 {p.published}편</summary>
        <p>{d.weekly}</p>
        {p.geo.map((row) => (
          <p key={row.key}>
            {row.key === "google"
              ? "Google AI"
              : row.key === "chat"
                ? "ChatGPT"
                : "별도 질문"}{" "}
            · 추천 / 측정　
            {row.prev.measured
              ? row.prev.yes + "/" + row.prev.measured
              : "—"} →{" "}
            {row.now.measured ? row.now.yes + "/" + row.now.measured : "—"}
          </p>
        ))}
      </details>
      <details>
        <summary>7일·28일 검증 근거와 작업일 보기</summary>
        <p>
          기간별 최근 8건 · 단일 가이드의 전후 노출이 각각 20회 이상이고 같은
          가이드의 수정이 겹치지 않을 때 클릭 변화를 비교해요. 원인을 확정할
          수는 없어요.
        </p>
        {p.evidence.map((r) => (
          <div className={s.job} key={r.date + r.days}>
            <PillButton
              onClick={() => {
                select(r.date);
                document
                  .getElementById("work-day")
                  ?.scrollIntoView({ block: "center" });
              }}
            >
              {r.date}
            </PillButton>
            <span>
              {r.days}일 · {r.verdict} · {r.slug ? "가이드" : "사이트"} 클릭{" "}
              {r.before?.clicks ?? "—"} → {r.after?.clicks ?? "—"}
            </span>
          </div>
        ))}
      </details>
      <details>
        <summary>전략 변화 이력 · 최근 30일</summary>
        {plans.map((a) => (
          <p key={a.date}>
            {a.date} · {tactics[a.decision.tactic]} · {a.decision.change}
          </p>
        ))}
      </details>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          show(answerQuestion(q, p));
        }}
      >
        <input
          required
          aria-label="전략 질문"
          maxLength={150}
          value={q}
          onChange={(e) => ask(e.target.value)}
          placeholder="최근 7일 클릭은 얼마나 늘었어?"
        />
        <PillButton type="submit">기록에 질문</PillButton>
      </form>
      <small>
        저장된 분석과 실측값에서 검색어·성과·원인·내일 계획을 찾아요.
      </small>
      {answer && <p role="status">{answer}</p>}
    </section>
  );
}
