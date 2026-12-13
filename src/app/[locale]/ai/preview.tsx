import { useState } from "react";
import type { Brief } from "@/lib/ai/brief";
import { catalog, tokens } from "@/lib/ai/catalog";
import { SectionHeading } from "@/components/section-heading";
import { Cover, Icon } from "./artwork";
import s from "./workspace.module.css";

const tabs = [
  ["기획서", "file"],
  ["화면 구성", "screen"],
  ["디자인 시스템", "layers"],
  ["QA 체크리스트", "check"],
] as const;

function Overview({ plan }: { plan: Brief }) {
  return (
    <div className={s.overview}>
      <div className={s.cover}>
        <div>
          <small>PRODUCT BRIEF</small>
          <h3>{plan.title}</h3>
        </div>
        <Cover />
      </div>
      {[
        ["기획 배경과 목표", plan.goal],
        ["주요 사용자", plan.audience],
        ["사용 흐름", plan.steps],
        ["동작 규칙", plan.rules],
      ].map(([title, rows], i) => (
        <section key={i} className={s.section}>
          <h4>
            <b>0{i + 1}</b>
            {title}
          </h4>
          {Array.isArray(rows) ? (
            <ul>
              {rows.map((row, j) => (
                <li key={j}>{row}</li>
              ))}
            </ul>
          ) : (
            <p>{rows}</p>
          )}
        </section>
      ))}
    </div>
  );
}

function Flow({ plan }: { plan: Brief }) {
  const [index, setIndex] = useState(0);
  const screen = plan.screens[index];
  return (
    <>
      <h3>화면 흐름 미리보기</h3>
      <p>아래 버튼으로 화면을 넘겨 보세요. 실제 데이터는 바뀌지 않아요.</p>
      <div className={s.flow}>
        <div className={s.browser}>
          <span /> <span /> <span /> <small>POKIT WEB</small>
        </div>
        <div aria-live="polite">
          <SectionHeading
            kicker={"STEP 0" + (index + 1)}
            title={screen.title}
          />
          <p>{screen.description}</p>
          {index === plan.screens.length - 1 ? (
            <>
              <strong>{screen.action}</strong>
              <button onClick={() => setIndex(0)}>
                <Icon name="reset" />
                처음부터 보기
              </button>
            </>
          ) : (
            <button onClick={() => setIndex(index + 1)}>
              {screen.action}
              <Icon name="arrow" />
            </button>
          )}
        </div>
      </div>
      {plan.screens.map((row, i) => (
        <button
          key={i}
          className={s.step}
          aria-pressed={index === i}
          onClick={() => setIndex(i)}
        >
          <b>0{i + 1}</b>
          {row.title}
          <Icon name="next" />
        </button>
      ))}
    </>
  );
}

function Design({ plan }: { plan: Brief }) {
  return (
    <>
      <h3>POKIT 웹 스타일</h3>
      <p>현재 매거진에서 사용하는 색상과 컴포넌트를 기준으로 검토해요.</p>
      <div className={s.tokens}>
        {Object.entries(tokens).map(([label, token]) => (
          <div key={label}>
            <span style={{ background: "var(--color-" + token + ")" }} />
            {label}
          </div>
        ))}
      </div>
      <h3>재사용할 수 있는 요소</h3>
      {!plan.reuse.length && <p>일치하는 요소가 없습니다.</p>}
      {plan.reuse.map((key, i) => (
        <div key={i} className={s.component}>
          <strong>{catalog[key][0]}</strong>
          <p>{catalog[key][1]}</p>
          <code>src/components/{catalog[key][2]}.tsx</code>
        </div>
      ))}
      <h3>추가로 필요한 작업</h3>
      {plan.additions.length ? (
        <ul>
          {plan.additions.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>없음</p>
      )}
    </>
  );
}

function Checklist({ plan }: { plan: Brief }) {
  const [checked, setChecked] = useState<number[]>([]);
  return (
    <>
      <h3>QA 체크리스트</h3>
      <p>검토한 항목을 표시하세요. 체크 상태는 이 화면에서만 유지돼요.</p>
      <div className={s.progress}>
        <progress value={checked.length} max={plan.qa.length} />{" "}
        {checked.length} / {plan.qa.length}
      </div>
      {plan.qa.map((row, i) => (
        <label className={s.task} key={i}>
          <input
            type="checkbox"
            checked={checked.includes(i)}
            onChange={(e) =>
              setChecked(
                e.target.checked
                  ? [...checked, i]
                  : checked.filter((n) => n !== i),
              )
            }
          />
          {row}
        </label>
      ))}
    </>
  );
}

export function Preview({ plan }: { plan: Brief }) {
  const [tab, setTab] = useState(0);
  return (
    <>
      <nav className={s.tabs} aria-label="문서 구성">
        {tabs.map(([label, icon], i) => (
          <button
            key={label}
            onClick={() => setTab(i)}
            aria-pressed={tab === i}
          >
            <Icon name={icon} size={16} />
            {label}
          </button>
        ))}
      </nav>
      <div className={s.document}>
        {[Overview, Flow, Design, Checklist].map((Panel, i) => (
          <div
            key={i}
            hidden={tab !== i}
            className={i === 1 ? s.noPrint : s.print}
          >
            <Panel plan={plan} />
          </div>
        ))}
        <div className={s.printOnly}>
          <h3>화면 구성</h3>
          {plan.screens.map((row, i) => (
            <p key={i}>
              {row.title} · {row.description} · {row.action}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}
