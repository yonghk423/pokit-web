import { useState } from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import type { MapCheck, IndexCheck } from "@/lib/analytics/growth/inspection";
import type { SearchHealth } from "@/lib/analytics/growth/model";
import s from "./panel.module.css";
const fmt = (n: number | null) => (n == null ? "—" : n.toLocaleString("ko-KR"));
function Inspection({
  checks,
  maps,
}: {
  checks: IndexCheck[];
  maps: MapCheck[] | null;
}) {
  return (
    <>
      <h3>URL 색인 상태</h3>
      {checks.map((c) => (
        <div className={s.probe} key={c.path}>
          <PillLink href={c.path} target="_blank" rel="noopener">
            {c.path} ↗
          </PillLink>
          <b>
            {c.status === "PASS"
              ? "색인 확인"
              : c.status === "FAIL"
                ? "색인 문제"
                : "확인 필요"}{" "}
            · {c.coverage}
          </b>
          <small>
            최근 크롤링 {c.crawled ?? "—"} · robots {c.robots} · 수집 {c.fetch}{" "}
            · 대표 URL{" "}
            {c.canonical == null ? "미확인" : c.canonical ? "일치" : "다름"}
          </small>
        </div>
      ))}
      {!checks.length && <p>조회한 색인 정보가 없어요.</p>}
      <h3>등록된 사이트맵</h3>
      {maps?.map((m) => (
        <div key={m.path} className={s.probe}>
          <PillLink href={m.path} target="_blank" rel="noopener">
            {m.path} ↗
          </PillLink>
          <b>
            제출 {fmt(m.submitted)} · 오류 {m.errors} · 경고 {m.warnings}
          </b>
          <small>
            {m.pending
              ? "처리 대기"
              : "마지막 다운로드 " + (m.last ?? "미확인")}
          </small>
        </div>
      ))}
      {!maps?.length && (
        <p>{maps ? "등록된 사이트맵이 없어요." : "사이트맵 조회 지연"}</p>
      )}
      <small>
        Google에 저장된 색인 상태예요. 제출 수는 색인된 페이지 수와 다를 수
        있어요.
      </small>
    </>
  );
}

export function Technical({
  health,
  admin,
}: {
  health?: SearchHealth;
  admin: boolean;
}) {
  const [manual, set] = useState<{
      check: IndexCheck;
      sitemaps: MapCheck[] | null;
    }>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  if (!health && !admin) return null;
  return (
    <details className={s.tech}>
      <summary>URL 색인과 사이트맵{health ? " · " + health.date : ""}</summary>
      {health && <Inspection checks={health.checks} maps={health.sitemaps} />}
      {admin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const path = new FormData(e.currentTarget).get("path");
            wait(true);
            fail(false);
            set(undefined);
            try {
              const res = await fetch("/api/analytics/growth/inspect", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ path }),
              });
              if (!res.ok) throw Error();
              set(await res.json());
            } catch {
              fail(true);
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            공개 앱·기사 경로
            <input required name="path" defaultValue="/ko/app" />
          </label>
          <PillButton type="submit" disabled={busy}>
            {busy ? "확인 중…" : "색인과 사이트맵 조회"}
          </PillButton>
          {error && <p role="alert">공개 경로와 조회 권한을 확인해 주세요.</p>}
          {manual && (
            <Inspection checks={[manual.check]} maps={manual.sitemaps} />
          )}
        </form>
      )}
    </details>
  );
}
