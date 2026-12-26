"use client";

import { useState } from "react";
import { PillButton } from "@/components/pill-button";
import { planReuse } from "@/design-system/reuse";

const examples = [
  "글 카드에 북마크 저장 버튼 추가",
  "서재에서 책 검색",
  "전체 보기 링크",
];

export function ReuseFinder() {
  const [request, setRequest] = useState(examples[0]);
  const [copied, setCopied] = useState("");
  const { decision, candidates, notes } = planReuse(request);
  async function copy(name: string, statement: string) {
    try {
      await navigator.clipboard.writeText(statement);
      setCopied(name + " import 복사 완료");
    } catch {
      setCopied("아래 import 문을 선택해 복사하세요.");
    }
  }
  return (
    <div className="min-w-0 rounded-2xl border border-ink/15 bg-white/60 p-5 sm:p-7">
      <label className="text-lg font-bold" htmlFor="reuse-query">
        어떤 UI를 만들까요?
      </label>
      <p className="mt-1 text-sm text-muted">
        Codex가 개발 전에 사용하는 검색 규칙을 직접 확인하세요. 입력은
        브라우저에서만 처리합니다.
      </p>
      <input
        id="reuse-query"
        className="mt-4 w-full rounded-lg border border-ink/30 bg-white px-4 py-3"
        value={request}
        maxLength={180}
        onChange={(e) => {
          setRequest(e.target.value);
          setCopied("");
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {examples.map((text) => (
          <PillButton
            key={text}
            aria-pressed={request === text}
            onClick={() => {
              setRequest(text);
              setCopied("");
            }}
          >
            {text}
          </PillButton>
        ))}
      </div>
      <div role="status" className="mt-6 text-sm font-semibold text-green">
        {request.trim()
          ? decision + " · " + candidates.length + "개"
          : "요청을 입력하세요."}{" "}
        {copied}
      </div>
      {request.trim() &&
        notes.map((note) => (
          <p key={note} className="mt-2 text-sm leading-relaxed">
            {note}
          </p>
        ))}
      {candidates.map(({ name, label, use, statement, story, check }) => (
        <article key={name} className="mt-4 border-t border-ink/15 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold wrap-anywhere">
              {name}{" "}
              <span className="text-sm font-normal text-muted">{label}</span>
            </h3>
            <a
              href={story}
              className="text-sm font-semibold text-green underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
            >
              Storybook ↗
            </a>
          </div>
          <p className="mt-2 text-sm leading-relaxed">{use}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-paper p-3">
            <code className="text-xs wrap-anywhere">{statement}</code>
            <PillButton
              aria-label={name + " import 복사"}
              onClick={() => copy(name, statement)}
            >
              복사
            </PillButton>
          </div>
          <details className="mt-2 text-sm text-muted">
            <summary>검증할 동작</summary>
            <p className="mt-2">{check}</p>
          </details>
        </article>
      ))}
    </div>
  );
}
