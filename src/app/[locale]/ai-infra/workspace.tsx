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
import { DisplayHeading } from "@/components/display-heading";
import { cn, monoContainer } from "@/lib/cn";
import { coverImageUrl } from "@/sanity/image";
import { Icon } from "./artwork";
import { Preview } from "./preview";
import s from "./workspace.module.css";

// Published POKIT magazine covers. A shared document can never specify an image URL.
const photos = {
  bookmark: "image-d49ee92fab82a319cb27dda6f3955c12d8ad056c-1600x1067-jpg",
  search: "image-b7afb827814bbf229456f9fe8af99edcb8fe928d-1600x1068-jpg",
  calendar: "image-45967a56123ad99d987514edf11ed14b68c84714-1600x1071-jpg",
  draft: "image-5c714fb61380e2c821cdad6730fa8d663dd05f1b-1600x2400-jpg",
};

const dialogs = {
  help: "사용 가이드",
  feedback: "의견 보내기",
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
  if (!result.ok) throw new Error(data.error || "요청을 처리하지 못했어요.");
  return data;
}
function errorText(error: unknown) {
  return error instanceof Error && /[가-힣]/.test(error.message)
    ? error.message
    : "연결을 확인한 뒤 다시 시도해 주세요.";
}

function Feedback({
  mode,
  store,
  done,
}: {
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
        웹 의견함을 준비 중이에요.{" "}
        <a href={"mailto:" + site.supportEmail + "?subject=POKIT%20AI%20Infra"}>
          이메일로 의견 보내기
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
      <p>이 기획서가 업무에 얼마나 도움이 됐나요?</p>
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
          placeholder="도움이 된 점이나 아쉬운 부분을 알려 주세요."
        />
      </label>
      <p className={s.note}>
        개인정보나 회사 기밀은 입력하지 마세요.{" "}
        {store === "local"
          ? "이 개발 서버에만 저장돼요."
          : "관리자에게 평점·직군·의견이 전달돼요. Slack 알림에서는 의견 본문을 제외해요."}{" "}
        기획서 본문은 보내지 않아요.
      </p>
      {error && <p role="alert">{error}</p>}
      <button className={s.primary} disabled={!rating || pending}>
        {pending ? "저장 중…" : "의견 제출"}
      </button>
    </form>
  );
}

export function Workspace({ live, store }: { live: boolean; store: Store }) {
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
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLElement>(null);
  const { plan, mode } = doc;
  const readonly = mode === "shared";
  const selected = examples.find((ex) => ex.request === request.trim());
  const sample = examples.find((ex) => ex.plan.title === plan.title);
  const cover = coverImageUrl(
    { asset: { _ref: photos[sample?.icon ?? "draft"] } },
    1500,
    750,
  );
  useEffect(() => {
    function load() {
      if (!window.location.hash.startsWith("#brief=")) return;
      try {
        setDoc({ plan: readShare(window.location.hash), mode: "shared" });
        setRevision((r) => r + 1);
      } catch {
        setError("공유 링크가 불완전해요. 전체 링크를 다시 복사해 주세요.");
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
    setDoc(next);
    setRevision((r) => r + 1);
    setError("");
    setNotice("기획서를 준비했어요.");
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
      setNotice("클립보드에 복사했어요.");
    } catch {
      if (dialog) setDialogError("브라우저의 클립보드 권한을 확인해 주세요.");
      else setError("복사할 수 없어요. 내보내기에서 파일을 저장하세요.");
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
    <div className={s.workspace}>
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
            <button onClick={() => open("help")}>사용 가이드</button>
            <button onClick={() => open("feedback")}>의견 보내기</button>
          </div>
        </div>
      </header>
      <main className={cn(monoContainer, s.main)}>
        <div className={readonly ? s.single : s.columns}>
          {!readonly && (
            <aside className={s.aside}>
              <div className={s.intro}>
                <DisplayHeading
                  line1="아이디어를"
                  accent="기획서로."
                  className="text-[clamp(2.45rem,4.8vw,4.75rem)]"
                />
                <p>
                  필요한 기능을 적으면 POKIT 웹 디자인 시스템에 맞춰 화면 흐름과
                  QA 체크리스트까지 정리해요.
                </p>
              </div>
              <form
                className={s.editor}
                onSubmit={(e) => {
                  e.preventDefault();
                  void generate(!live);
                }}
              >
                <div className={s.heading}>
                  <label htmlFor="idea">어떤 기능이 필요한가요?</label>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setRequest("");
                      setError("");
                      input.current?.focus();
                    }}
                  >
                    <Icon name="reset" size={14} />
                    초기화
                  </button>
                </div>
                <div className={s.field}>
                  <textarea
                    id="idea"
                    ref={input}
                    disabled={pending}
                    maxLength={800}
                    rows={4}
                    placeholder="누가 어떤 상황에서 무엇을 하고 싶은지 적어 주세요."
                    value={request}
                    onChange={(e) => {
                      setRequest(e.target.value);
                      setError("");
                    }}
                  />
                  <span>{request.length} / 800</span>
                </div>
                <div className={s.presets}>
                  <span>예시</span>
                  {examples.map((ex) => (
                    <button
                      type="button"
                      key={ex.name}
                      aria-pressed={selected === ex}
                      disabled={pending}
                      onClick={() => {
                        setRequest(ex.request);
                        setError("");
                        if (mode === "sample" && sample !== ex) {
                          setDoc({ plan: ex.plan, mode: "sample" });
                          setRevision((r) => r + 1);
                        }
                      }}
                    >
                      {ex.name}
                    </button>
                  ))}
                </div>
                <div className={s.submit}>
                  <button
                    className={s.primary}
                    disabled={pending || request.trim().length < 3}
                  >
                    {pending
                      ? "기획서 작성 중…"
                      : live
                        ? "AI 기획서 만들기"
                        : "기획서 만들기"}
                    <Icon name="arrow" />
                  </button>
                  {live && (
                    <button
                      type="button"
                      className={s.template}
                      disabled={pending || request.trim().length < 3}
                      onClick={() => generate(true)}
                    >
                      템플릿으로 작성
                    </button>
                  )}
                </div>
                <p className={s.note}>
                  {live
                    ? "AI 작성 시 요청을 OpenAI로 보내요. 개인정보와 기밀은 제외해 주세요."
                    : "데모에서는 템플릿으로 기획서를 작성해요."}
                </p>
              </form>
              <button
                className={s.codex}
                disabled={pending}
                onClick={() => open("codex")}
              >
                Codex에서 작성한 기획서 가져오기
                <span aria-hidden="true">↗</span>
              </button>
            </aside>
          )}
          <section
            className={s.preview}
            ref={result}
            tabIndex={-1}
            aria-label="기획서 미리보기"
            aria-busy={pending}
          >
            {cover && cover !== failedCover && (
              <div className={s.cover}>
                <Image
                  key={cover}
                  onError={() => setFailedCover(cover)}
                  src={cover}
                  alt=""
                  fill
                  loading="eager"
                  unoptimized
                  className="object-cover"
                />
              </div>
            )}
            <div className={s.heading}>
              <p className={s.byline}>
                {readonly ? "공유받은 기획서" : modes[mode]}
                {mode === "sample" && sample && (
                  <span>
                    0{examples.indexOf(sample) + 1} / 0{examples.length}
                  </span>
                )}
              </p>
              <div className={s.actions}>
                <button
                  title="전체 복사"
                  aria-label="전체 복사"
                  onClick={() => copy(asText(plan))}
                >
                  <Icon name="copy" />
                </button>
                <button
                  title="내보내기"
                  aria-label="내보내기"
                  onClick={() => open("export")}
                >
                  <Icon name="download" />
                </button>
                <button onClick={() => open("share")}>
                  공유
                  <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
            {readonly ? (
              <h1 className={s.title}>{plan.title}</h1>
            ) : (
              <h2 className={s.title} aria-live="polite">
                {plan.title}
              </h2>
            )}
            {readonly && (
              <p className={s.note}>
                링크로 공유받은 문서예요. 의견은 POKIT 운영자에게 전달돼요.
              </p>
            )}
            <Preview plan={plan} key={revision} />
            <div className={s.bottom}>
              <span>이 기획서가 도움이 됐나요?</span>
              <button className="button-pill" onClick={() => open("feedback")}>
                의견 보내기
              </button>
            </div>
          </section>
          {readonly && (
            <button
              onClick={() => location.assign("/ko/ai-infra")}
              className={s.primary}
            >
              새 기획서 만들기
              <Icon name="arrow" />
            </button>
          )}
        </div>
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
              <h2 id="modalTitle">{dialogs[dialog]}</h2>
              <button aria-label="닫기" onClick={close}>
                <Icon name="close" size={22} />
              </button>
            </div>
            {dialog === "feedback" && (
              <Feedback
                mode={mode}
                store={store}
                done={() => {
                  close();
                  setNotice("의견을 저장했어요. 고맙습니다!");
                }}
              />
            )}
            {dialog === "help" && (
              <>
                <h3>1. 필요한 기능을 설명하세요</h3>
                <p>
                  예시를 선택하거나 직접 입력하고 기획서를 만드세요.{" "}
                  {live
                    ? "AI 요청과 템플릿 중 선택할 수 있어요."
                    : "데모에서는 예시에 준비된 문서를, 직접 입력한 내용에는 규칙 기반 초안을 제공해요."}
                </p>
                <h3>2. 팀과 함께 검토하세요</h3>
                <p>
                  화면 구성에서 버튼을 눌러 흐름을 따라가고, 디자인 시스템에서
                  기존 요소를 확인하세요. QA 항목은 직접 체크할 수 있어요.
                </p>
                <h3>3. 의견을 나눠 보세요</h3>
                <p>
                  공유 링크를 보내거나 내보내기에서 PDF로 저장하세요. 의견은
                  서비스 운영자에게 전달돼요.
                </p>
                <h3>개발자용 Codex 스킬</h3>
                <p>
                  <a href="/downloads/web-brief.zip" download>
                    Web Brief v0.1.0 다운로드
                  </a>{" "}
                  · 설치 안내가 포함돼요.
                </p>
                <button className={s.primary} onClick={close}>
                  확인
                </button>
              </>
            )}
            {dialog === "share" && (
              <>
                <p>
                  링크를 가진 누구나 기획서를 볼 수 있고 공유를 취소할 수
                  없어요. 개인정보와 기밀이 없는지 확인하세요.
                </p>
                {/^localhost$|^127\./.test(location.hostname) && (
                  <p role="alert">
                    로컬 주소라서 이 컴퓨터에서만 열려요. 다른 사람에게는 PDF를
                    전달하세요.
                  </p>
                )}
                <input
                  aria-label="공유 링크"
                  readOnly
                  value={shared}
                  onFocus={(e) => e.target.select()}
                />
                <button className={s.primary} onClick={() => copy(shared)}>
                  공유 링크 복사
                </button>
              </>
            )}
            {dialog === "export" && (
              <>
                <button className={s.secondary} onClick={save}>
                  Markdown 파일 저장
                </button>
                <button
                  className={s.primary}
                  onClick={() => {
                    close();
                    window.print();
                  }}
                >
                  인쇄 또는 PDF 저장
                </button>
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
                      "기획서 형식이 맞지 않아요. 요청문에 있는 JSON 예시와 길이 제한을 확인해 주세요.",
                    );
                  }
                }}
              >
                <p>
                  요청문을 복사해 Codex에서 실행한 뒤 답변을 여기에 붙여
                  넣으세요. 가져온 문서는 브라우저에서만 열려요.
                </p>
                <button
                  type="button"
                  className={s.secondary}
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
                </button>
                <textarea
                  name="json"
                  required
                  rows={6}
                  maxLength={20000}
                  aria-label="Codex 응답"
                  placeholder="Codex에서 작성한 JSON 붙여넣기"
                />
                <button className={s.primary}>기획서 열기</button>
              </form>
            )}
            {dialogError && <p role="alert">{dialogError}</p>}
          </>
        )}
      </dialog>
    </div>
  );
}
