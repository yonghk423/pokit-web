"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import {
  asText,
  briefSchema,
  examples,
  modes,
  roles,
  systemPrompt,
  type Brief,
  type Mode,
} from "@/lib/ai/brief";
import { readShare, shareHash } from "@/lib/ai/share";
import Image from "next/image";
import Link from "next/link";
import { cn, monoContainer } from "@/lib/cn";
import { Icon } from "./artwork";
import { PillButton } from "@/components/pill-button";
import { Preview } from "./preview";
import { Hub } from "./hub";
import { features, reviewName } from "@/lib/ai/reviews";
import s from "./workspace.module.css";

const dialogs = {
  help: "사용 가이드",
  feedback: "기획서 검토 의견",
  share: "기획서 공유",
  codex: "Codex에서 작성하기",
  export: "문서 내보내기",
};
type Dialog = keyof typeof dialogs;
type Store = "local" | "supabase" | "off";
type DocumentState = { plan: Brief; mode: Mode | "shared" };

async function send(body: unknown) {
  const result = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55000),
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}
function errorText(error: unknown) {
  return error instanceof Error && /[가-힣]/.test(error.message)
    ? error.message
    : "연결 상태를 확인한 후 다시 시도하십시오.";
}

async function documentKey(plan: Brief) {
  const bytes = new TextEncoder().encode(shareHash(plan));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return (
    "brief-" +
    Array.from(new Uint8Array(digest).slice(0, 12), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}
function DocumentNumber({ plan }: { plan: Brief }) {
  const [id, setId] = useState("");
  useEffect(() => {
    let active = true;
    documentKey(plan)
      .then((value) => {
        if (active) setId(value.slice(6, 16));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [plan]);
  return id ? <p className={s.note}>검토용 문서 번호 · {id}</p> : null;
}
function Suggestion({ target, store }: { target: string; store: Store }) {
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className={s.suggestion}>
        <p role="status">{reviewName(target)} 건의가 접수됐습니다.</p>
        <PillButton onClick={() => setDone(false)}>추가 건의 작성</PillButton>
      </div>
    );
  return (
    <form
      className={s.suggestion}
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || !comment.trim()) return;
        const role = new FormData(e.currentTarget).get("role");
        setPending(true);
        setError("");
        try {
          await send({
            action: "suggest",
            target,
            comment,
            role,
            shareWithSlack: true,
          });
          setDone(true);
          setComment("");
        } catch (err) {
          setError(errorText(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <label>
        건의 내용
        <textarea
          required
          maxLength={500}
          rows={5}
          disabled={pending}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={
            target === "general"
              ? "어떤 기능이 언제 필요했는지 적어 주세요."
              : target.endsWith("-design")
                ? "예) 모바일에서 글자가 작아 읽기 어려워요. 본문 크기를 키워 주세요."
                : "어떤 상황에서 불편했고 어떻게 바뀌면 좋을지 적어 주세요."
          }
        />
      </label>
      <div className={s.heading}>
        <label>
          직군 (선택){" "}
          <select disabled={pending} name="role">
            {roles.map((role) => (
              <option key={role}>{role}</option>
            ))}
          </select>
        </label>
        <span>{comment.length} / 500</span>
      </div>
      <p className={s.note}>
        개인정보와 기밀 정보는 제외해 주세요.{" "}
        {store === "local"
          ? "개발 서버에만 저장됩니다."
          : "‘건의 보내기’를 누르면 건의 내용, 대상, 직군이 운영팀의 비공개 Slack 채널 #pokit-web-feedback에 공유됩니다."}
      </p>
      {store === "off" && <p role="alert">현재 건의를 접수할 수 없습니다.</p>}
      {error && <p role="alert">{error}</p>}
      <PillButton
        type="submit"
        disabled={store === "off" || pending || !comment.trim()}
      >
        {pending ? "접수 중…" : "건의 보내기"}
      </PillButton>
    </form>
  );
}
function Feedback({
  plan,
  mode,
  store,
  done,
}: {
  plan: Brief;
  mode: DocumentState["mode"];
  store: Store;
  done: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (store === "off")
    return (
      <p>
        현재 웹에서 의견을 제출할 수 없습니다.{" "}
        <a href={"mailto:" + site.supportEmail + "?subject=POKIT%20AI%20Infra"}>
          이메일로 의견 제출
        </a>
      </p>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setPending(true);
        try {
          await send({
            action: "feedback",
            target: await documentKey(plan),
            rating,
            role: data.get("role"),
            comment: data.get("comment"),
            mode,
          });
          done();
        } catch (err) {
          setError(errorText(err));
          setPending(false);
        }
      }}
    >
      <p>기획서의 업무 활용도 (필수, 5점 만점)</p>
      <div className={s.stars}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            aria-label={i + "점"}
            aria-pressed={rating === i}
            onClick={() => setRating(i)}
          >
            <Icon name="star" fill={i <= rating} size={31} />
          </button>
        ))}
      </div>
      <label>
        직군 (선택)
        <select name="role">
          {roles.map((role) => (
            <option key={role}>{role}</option>
          ))}
        </select>
      </label>
      <label>
        의견 (선택)
        <textarea
          name="comment"
          rows={4}
          maxLength={500}
          placeholder="수정이 필요한 항목과 개선 의견을 입력하십시오."
        />
      </label>
      <p className={s.note}>
        개인정보와 기밀 정보는 입력하지 마십시오.{" "}
        {store === "local"
          ? "개발 서버에만 저장됩니다."
          : "관리자는 평점, 직군, 의견을 확인할 수 있습니다. Slack 알림에는 의견 본문이 포함되지 않습니다."}{" "}
        기획서 본문은 전송하지 않습니다.
      </p>
      {error && <p role="alert">{error}</p>}
      <PillButton type="submit" disabled={!rating || pending}>
        {pending ? "저장 중…" : "의견 제출"}
      </PillButton>
    </form>
  );
}

export function Workspace({ live, store }: { live: boolean; store: Store }) {
  const [dark, setDark] = useState(true);
  const [source, setSource] = useState<string>(examples[0].request);
  const [request, setRequest] = useState<string>(examples[0].request);
  const [doc, setDoc] = useState<DocumentState>({
    plan: examples[0].plan,
    mode: "sample",
  });
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [shared, setShared] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLElement>(null);
  const [sharedPlan, setSharedPlan] = useState<Brief | null>(null);
  const [route, setRoute] = useState<string>(features[0].id);
  const readonly = route === "brief" && !!sharedPlan;
  const { plan, mode } = readonly
    ? { plan: sharedPlan, mode: "shared" as const }
    : doc;
  const hub = route !== "planning" && !readonly;
  const selected = examples.find((ex) => ex.request === request.trim());
  useEffect(() => {
    function load() {
      modal.current?.close();
      setDialog(null);
      setError("");
      const hash = location.hash;
      if (!hash.startsWith("#brief=")) {
        const slug = hash.replace(/^#review=/, "");
        setRoute(
          hash === "#planning"
            ? "planning"
            : slug === "general" ||
                features.some((f) => slug === f.id || slug === f.id + "-design")
              ? slug
              : features[0].id,
        );
        return;
      }
      try {
        const sharedPlan = readShare(hash);
        setRoute("brief");
        setSharedPlan(sharedPlan);
        setRevision((r) => r + 1);
      } catch {
        setError("공유 링크가 유효하지 않습니다. 전체 주소를 확인하십시오.");
      }
    }
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  function open(type: Dialog) {
    setDialogError("");
    if (type === "share")
      setShared(location.origin + location.pathname + shareHash(plan));
    setDialog(type);
    modal.current?.showModal();
  }
  function close() {
    modal.current?.close();
    setDialog(null);
  }
  function show(next: DocumentState) {
    setSource(request);
    setDoc(next);
    setRevision((r) => r + 1);
    setError("");
    setNotice("기획서를 불러왔습니다.");
    result.current?.focus({ preventScroll: true });
    const top = result.current?.getBoundingClientRect().top;
    if (
      top !== undefined &&
      (top < 60 || window.matchMedia("(max-width: 900px)").matches)
    ) {
      result.current?.scrollIntoView({ block: "start" });
    }
  }
  async function generate(useTemplate: boolean) {
    setPending(true);
    setError("");
    try {
      const response = await send({ action: "generate", request, useTemplate });
      show({ plan: briefSchema.parse(response.plan), mode: response.mode });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPending(false);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      if (dialog) close();
      setNotice("클립보드에 복사했습니다.");
    } catch {
      if (dialog) setDialogError("브라우저의 클립보드 권한을 확인하십시오.");
      else setError("복사할 수 없습니다. 내보내기에서 파일을 저장하십시오.");
    }
  }
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([asText(plan)], { type: "text/markdown;charset=utf-8" }),
    );
    a.download = "pokit-brief.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    close();
  }
  return (
    <div className={s.workspace} data-dark={dark}>
      <header className={s.header}>
        <div className={cn(monoContainer, s.bar)}>
          <div className={s.brand}>
            <Link href="/ko" aria-label="POKIT 홈">
              <Image
                src="/icon.png"
                alt=""
                width={32}
                height={32}
                loading="eager"
              />
              {site.name}
            </Link>
            <span aria-hidden="true">/</span>
            {readonly ? (
              <button onClick={() => location.assign("/ko/ai-infra")}>
                AI Infra
              </button>
            ) : (
              <span aria-current="page">AI Infra</span>
            )}
          </div>
          <div className={s.tools}>
            <PillButton onClick={() => open("help")}>사용 가이드</PillButton>
            <button
              className={s.theme}
              onClick={() => setDark(!dark)}
              aria-label={dark ? "라이트 모드로 전환" : "다크 모드로 전환"}
              title={dark ? "라이트 모드" : "다크 모드"}
            >
              <Icon name={dark ? "sun" : "moon"} size={20} />
            </button>
          </div>
        </div>
      </header>
      <main className={cn(monoContainer, s.main)}>
        {!readonly && (
          <nav aria-label="작업 선택" className={s.navigation}>
            <a href="#review=search" aria-current={hub ? "page" : undefined}>
              개선 건의
            </a>
            <a href="#planning" aria-current={!hub ? "page" : undefined}>
              AI 기획서
            </a>
          </nav>
        )}
        {hub ? (
          <Hub route={route} copy={copy}>
            <Suggestion key={route} target={route} store={store} />
          </Hub>
        ) : (
          <>
            {!readonly && (
              <header className={s.intro}>
                <h1>웹 기능 기획서</h1>
                <p>
                  요구사항을 입력하면 POKIT 웹 디자인 시스템을 바탕으로 화면
                  흐름과 QA 체크리스트를 포함한 기획서를 작성합니다.
                </p>
              </header>
            )}
            <div className={readonly ? s.single : s.columns}>
              {!readonly && (
                <aside className={s.aside}>
                  <form
                    className={s.editor}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void generate(!live);
                    }}
                  >
                    <div className={s.heading}>
                      <label htmlFor="idea">기능 요구사항</label>
                      <button
                        type="button"
                        className={s.reset}
                        disabled={pending}
                        onClick={() => {
                          setRequest("");
                          setError("");
                          input.current?.focus();
                        }}
                      >
                        입력 지우기
                      </button>
                    </div>
                    <p id="hint" className={s.hint}>
                      누가, 언제, 무엇을 할 수 있어야 하는지 적어 주세요.
                    </p>
                    <div className={s.field}>
                      <textarea
                        id="idea"
                        aria-describedby="hint"
                        ref={input}
                        disabled={pending}
                        maxLength={800}
                        rows={5}
                        placeholder="대상 사용자, 사용 조건, 기대 결과를 입력하십시오."
                        value={request}
                        onChange={(e) => {
                          setRequest(e.target.value);
                          setError("");
                        }}
                      />
                      <span>{request.length} / 800</span>
                    </div>
                    <div
                      className={s.presets}
                      role="group"
                      aria-label="입력 예시"
                    >
                      <span>입력 예시</span>
                      {examples.map((ex) => (
                        <PillButton
                          key={ex.name}
                          aria-pressed={selected === ex}
                          disabled={pending}
                          onClick={() => {
                            setRequest(ex.request);
                            setError("");
                            if (
                              mode === "sample" &&
                              plan.title !== ex.plan.title
                            ) {
                              setSource(ex.request);
                              setDoc({ plan: ex.plan, mode: "sample" });
                              setRevision((r) => r + 1);
                            }
                          }}
                        >
                          {ex.name}
                        </PillButton>
                      ))}
                    </div>
                    <div className={s.submit}>
                      <PillButton
                        type="submit"
                        disabled={pending || request.trim().length < 3}
                      >
                        {pending
                          ? "기획서 작성 중…"
                          : live
                            ? "AI 기획서 생성"
                            : "기획서 작성"}
                      </PillButton>
                      {live && (
                        <PillButton
                          disabled={pending || request.trim().length < 3}
                          onClick={() => generate(true)}
                        >
                          템플릿으로 작성
                        </PillButton>
                      )}
                    </div>
                    <p className={s.note}>
                      {live
                        ? "AI 생성 시 입력 내용이 OpenAI로 전송됩니다. 개인정보와 기밀은 제외해 주세요. 템플릿은 AI 없이 정해진 양식으로 작성합니다."
                        : "현재는 AI 없이 정해진 양식으로 기획서를 작성합니다."}
                    </p>
                  </form>
                  <details className={s.resources}>
                    <summary>Codex 및 디자인 자료</summary>
                    <p className={s.note}>
                      Codex에서 작업 중이라면 Web Brief로 만든 기획서 JSON을
                      가져와 검토할 수 있습니다.
                    </p>
                    <PillButton
                      className={s.codex}
                      disabled={pending}
                      onClick={() => open("codex")}
                    >
                      Codex에서 작성한 기획서 가져오기
                    </PillButton>
                    <nav aria-label="기획 도구">
                      {[
                        ["Codex 스킬 설치", "/ko/ai-infra/marketplace"],
                        ["디자인 시스템", "/ko/ai-infra/design-system"],
                        ["Storybook", "/storybook"],
                      ].map(([label, href]) => (
                        <a
                          key={href}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {label} ↗
                        </a>
                      ))}
                    </nav>
                  </details>
                </aside>
              )}
              <section
                className={s.preview}
                ref={result}
                tabIndex={-1}
                aria-label="기획서 미리보기"
                aria-busy={pending}
              >
                <div className={s.heading}>
                  <div className={s.byline}>
                    {readonly ? "공유받은 기획서" : "기획서 미리보기"}
                    {mode !== "shared" && <span>{modes[mode]}</span>}
                  </div>
                  <div className={s.actions}>
                    <PillButton
                      title="전체 복사"
                      aria-label="전체 복사"
                      onClick={() => copy(asText(plan))}
                    >
                      복사
                    </PillButton>
                    <PillButton
                      title="내보내기"
                      aria-label="내보내기"
                      onClick={() => open("export")}
                    >
                      내보내기
                    </PillButton>
                    <PillButton onClick={() => open("share")}>공유</PillButton>
                  </div>
                </div>
                {!readonly && (pending || source.trim() !== request.trim()) && (
                  <p role="status" className={s.warning}>
                    {pending
                      ? "새 기획서를 작성하고 있습니다. 완료되면 아래 문서가 바뀝니다."
                      : "아래 문서에는 변경한 입력이 반영되지 않았습니다. 작성 버튼을 눌러 새 기획서를 만들어 주세요."}
                  </p>
                )}
                {readonly ? (
                  <h1 className={s.title}>{plan.title}</h1>
                ) : (
                  <h2 className={s.title} aria-live="polite">
                    {plan.title}
                  </h2>
                )}
                {readonly && (
                  <p className={s.note}>
                    공유된 문서는 읽기 전용입니다. 아래 탭에서 화면 구성과 검토
                    항목을 확인한 뒤 문서 하단에서 의견을 보내세요.
                  </p>
                )}
                <DocumentNumber plan={plan} key={"id-" + revision} />
                <Preview plan={plan} key={revision} />
                <div className={s.bottom}>
                  <span>검토 의견은 POKIT 운영자에게 전달됩니다.</span>
                  <PillButton onClick={() => open("feedback")}>
                    의견 보내기
                  </PillButton>
                </div>
              </section>
              {readonly && (
                <PillButton
                  onClick={() => location.assign("/ko/ai-infra#planning")}
                >
                  새 기획서 작성
                </PillButton>
              )}
            </div>
          </>
        )}{" "}
      </main>
      {notice && (
        <div role="status" className={s.toast}>
          <Icon name="mark" />
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className={s.toast}>
          {error}
          <button aria-label="닫기" onClick={() => setError("")}>
            <Icon name="close" />
          </button>
        </div>
      )}
      <dialog
        className={s.modal}
        ref={modal}
        aria-labelledby="modalTitle"
        onCancel={() => setDialog(null)}
      >
        {dialog && (
          <>
            <div className={s.heading}>
              <h2 id="modalTitle">
                {hub && dialog === "feedback" ? "검토 의견" : dialogs[dialog]}
              </h2>
              <button aria-label="닫기" onClick={close}>
                <Icon name="close" size={22} />
              </button>
            </div>
            {dialog === "feedback" && (
              <Feedback
                plan={plan}
                mode={mode}
                store={store}
                done={() => {
                  close();
                  setNotice("검토 의견을 제출했습니다.");
                }}
              />
            )}
            {dialog === "help" && hub && (
              <>
                <h3>건의 대상 선택</h3>
                <p>
                  사용한 기능을 고른 뒤 동작에 관한 내용은 ‘기능 개선’, 화면
                  배치나 가독성은 ‘디자인 개선’에 남겨 주세요. 목록에 없는
                  내용은 ‘기타·새 기능’을 선택하세요.
                </p>
                <h3>건의 작성</h3>
                <p>
                  불편했던 상황과 원하는 변화를 적어 주세요. 직군은 선택
                  사항입니다. 링크 복사는 건의 작성 화면만 공유하며 입력한
                  내용은 포함하지 않습니다.
                </p>
                <PillButton onClick={close}>확인</PillButton>
              </>
            )}
            {dialog === "help" && !hub && (
              <>
                <h3>1. 요구사항 입력</h3>
                <p>
                  기능 요구사항에 대상 사용자, 사용 조건, 기대 결과를
                  입력합니다.{" "}
                  {live
                    ? "AI 생성 또는 템플릿 작성을 선택합니다."
                    : "현재 입력 예시 또는 규칙 기반 템플릿으로 문서를 작성합니다."}
                </p>
                <h3>2. 산출물 검토</h3>
                <p>
                  화면 구성에서 단계별 동작을 확인합니다. 디자인 시스템에서 기존
                  컴포넌트와 추가 개발 항목을 구분하고, QA 체크리스트에 검토
                  결과를 표시합니다.
                </p>
                <h3>3. 공유 및 의견 제출</h3>
                <p>
                  공유 링크로 문서를 전달하거나 PDF 또는 Markdown 파일로 내보낼
                  수 있습니다. 공유 링크에는 현재 문서가 담기며 이후 변경 사항은
                  반영되지 않습니다. 링크는 만료되지 않고 회수할 수 없습니다.
                  검토자가 제출한 의견은 POKIT 운영자가 확인합니다.
                </p>
                <h3>개발자용 Codex 스킬</h3>
                <p>
                  <a
                    href="/ko/ai-infra/marketplace"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Web Brief 설치 및 업데이트 안내
                  </a>
                </p>
                <PillButton onClick={close}>확인</PillButton>
              </>
            )}
            {dialog === "share" && (
              <>
                <p>
                  링크가 있는 사람은 누구나 기획서를 열람할 수 있습니다.
                  만료일이 없으며, 공유 후에는 접근을 취소할 수 없습니다. 공유
                  전에 개인정보와 기밀 정보를 삭제하십시오.
                </p>
                {/^localhost$|^127\./.test(location.hostname) && (
                  <p role="alert">
                    이 주소는 현재 컴퓨터에서만 열립니다. 외부 공유 시 PDF를
                    사용하십시오.
                  </p>
                )}
                <input
                  aria-label="공유 링크"
                  readOnly
                  value={shared}
                  onFocus={(e) => e.target.select()}
                />
                <PillButton onClick={() => copy(shared)}>
                  공유 링크 복사
                </PillButton>
              </>
            )}
            {dialog === "export" && (
              <>
                <PillButton onClick={save}>Markdown 파일 저장</PillButton>
                <PillButton
                  onClick={() => {
                    close();
                    window.print();
                  }}
                >
                  인쇄 또는 PDF 저장
                </PillButton>
              </>
            )}
            {dialog === "codex" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  try {
                    const value = String(
                      new FormData(e.currentTarget).get("json"),
                    )
                      .trim()
                      .replace(/^\x60{3}(?:json)?/, "")
                      .replace(/\x60{3}$/, "");
                    const next = briefSchema.parse(JSON.parse(value));
                    close();
                    show({ plan: next, mode: "imported" });
                  } catch {
                    setDialogError(
                      "기획서 형식이 유효하지 않습니다. 요청문의 JSON 예시와 길이 제한을 확인하십시오.",
                    );
                  }
                }}
              >
                <p>
                  요청문을 복사해 Codex에서 실행한 후 JSON 응답을 아래에
                  입력합니다. 가져온 문서는 현재 브라우저에서만 처리됩니다.
                </p>
                <PillButton
                  disabled={request.trim().length < 3}
                  onClick={() =>
                    copy(
                      systemPrompt() +
                        "\n사용자 요청\n" +
                        JSON.stringify(request),
                    )
                  }
                >
                  Codex 요청문 복사
                </PillButton>
                <textarea
                  name="json"
                  required
                  rows={6}
                  maxLength={20000}
                  aria-label="Codex 응답"
                  placeholder="Codex에서 작성한 JSON 붙여넣기"
                />
                <PillButton type="submit">기획서 열기</PillButton>
              </form>
            )}
            {dialogError && <p role="alert">{dialogError}</p>}
          </>
        )}
      </dialog>
    </div>
  );
}
