"use client";

import { useState, type CSSProperties } from "react";
import {
  colors,
  colorNames,
  designPath,
  isSearchColor,
  moduleCount,
  proposalParams,
  searchRoles,
  searchContrast,
  tokenImpact,
  type Color,
  type Proposal,
} from "@/design-system/impact";
import { ArticlesArchiveSearch } from "@/components/articles-archive-search";
import messages from "@/i18n/messages/ko/archive.json";
import { references } from "@/design-system/references";
import styles from "./token-flow.module.css";

const featured: Color[] = ["button-surface", "brand", "ink", "muted"];
const alternatives: Color[] = [
  "brand",
  "pink-soft",
  "tertiary-light",
  "green",
  "ink",
];

export function TokenFlow({
  initial,
  proposal,
}: {
  initial: Color;
  proposal: Proposal | null;
}) {
  const [token, setToken] = useState(initial);
  const published = colors[token].$value.hex;
  const [hex, setHex] = useState(proposal?.hex ?? published);
  const [notice, setNotice] = useState("");
  const affected = tokenImpact(token);
  const direct = affected.filter(({ path }) => path.length === 1).length;
  const search = affected.find(({ id }) => id === "ArticlesArchiveSearch");
  const changed = published !== hex;
  const params = isSearchColor(token) ? proposalParams({ token, hex }) : null;

  function select(name: Color, value = colors[name].$value.hex) {
    setToken(name);
    setHex(value);
    setNotice("");
    history.replaceState(
      history.state,
      "",
      designPath(name, value === colors[name].$value.hex ? undefined : value),
    );
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setNotice("링크 복사 완료");
    } catch {
      setNotice("주소창의 링크를 복사해 주세요.");
    }
  }
  return (
    <section aria-labelledby="system-title">
      <div className={styles.title}>
        <div>
          <h1 id="system-title" lang="en">
            Design <em>System</em>
          </h1>
          <p>
            토큰을 선택해 영향을 받는 컴포넌트를 찾고, 변경안을 실제 화면과
            비교하세요.
          </p>
        </div>
        <button onClick={copy} aria-live="polite">
          {notice || "검토 링크 복사"}
        </button>
      </div>
      <div className={styles.flow}>
        <section className={styles.tokens}>
          <h2>색상 토큰</h2>
          <div className={styles.choices}>
            {featured.map((name) => (
              <button
                key={name}
                onClick={() => select(name)}
                aria-pressed={token === name}
              >
                <i style={{ background: colors[name].$value.hex }} />
                <span>
                  {isSearchColor(name) && searchRoles[name]}
                  <code>{name}</code>
                </span>
              </button>
            ))}
          </div>
          <select
            value={token}
            onChange={(event) => select(event.target.value as Color)}
            aria-label="전체 색상 토큰"
          >
            {colorNames.map((name) => (
              <option key={name} value={name}>
                {name} · {colors[name].$value.hex}
              </option>
            ))}
          </select>
          <a
            href="/storybook/index.html?path=/story/pokit-tokens--tokens"
            target="_blank"
            rel="noreferrer"
          >
            색상과 명암비 확인 ↗
          </a>
        </section>
        <section className={styles.consumers}>
          <h2>
            영향 범위{" "}
            <small>
              {affected.length} / {moduleCount}
            </small>
          </h2>
          <p>
            직접 사용 {direct}개　가져와서 사용 {affected.length - direct}개
          </p>
          <div className={styles.list} key={token}>
            {affected.map((item) => (
              <details key={item.id}>
                <summary>
                  <b>{item.label}</b>
                  <code>{item.id}</code>
                </summary>
                <p>{item.path.join(" → ")}</p>
                <p>{references[item.id].use}</p>
                <div>
                  <a target="_blank" rel="noreferrer" href={item.docs}>
                    Storybook ↗
                  </a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://github.com/yonghk423/pokit-web/blob/develop/" +
                      item.source
                    }
                  >
                    소스 ↗
                  </a>
                </div>
              </details>
            ))}
            {!affected.length && (
              <p>
                문서화된 컴포넌트의 정적 참조에서 이 색상을 찾지 못했습니다.
              </p>
            )}
          </div>
          <small>
            TSX의 색상 클래스와 import를 추적합니다. 조건부 사용을 포함합니다.
          </small>
        </section>
        <section className={styles.demo}>
          {params && search ? (
            <>
              <div className={styles.demoHeading}>
                <h2>적용 예시</h2>
                <a href={search.docs} target="_blank" rel="noreferrer">
                  Storybook ↗
                </a>
              </div>
              <div className={styles.path}>
                <code>{token}</code>
                {search.path.map((name) => (
                  <span key={name}>→　{references[name].label}</span>
                ))}
              </div>
              <div
                className={styles.sample}
                style={{ ["--color-" + token]: hex } as CSSProperties}
              >
                <ArticlesArchiveSearch
                  locale="ko"
                  messages={messages}
                  q="독서"
                  category="Routine"
                  sort="oldest"
                />
              </div>
              <div className={styles.editor}>
                <span>
                  {changed ? "변경안" : "현재 값"} <code>{hex}</code>
                </span>
                <div>
                  {alternatives.map((name) => {
                    const color = colors[name].$value.hex;
                    return (
                      <button
                        key={name}
                        style={{ background: color }}
                        onClick={() => select(token, color)}
                        aria-label={name + " 색상 적용"}
                        aria-pressed={hex === color}
                      />
                    );
                  })}
                  <input
                    type="color"
                    aria-label="직접 색상 선택"
                    value={hex}
                    onChange={(event) =>
                      select(token, event.target.value.toUpperCase())
                    }
                  />
                </div>
                <button disabled={!changed} onClick={() => select(token)}>
                  복원
                </button>
              </div>
              <div className={styles.contrast} aria-live="polite">
                {searchContrast(token, hex).map(
                  ({ element, ratio, meetsNormalTextAA }) => (
                    <span key={element} data-pass={meetsNormalTextAA}>
                      {element} {ratio.toFixed(2)}:1 ·{" "}
                      {meetsNormalTextAA ? "AA 충족" : "대비 부족"}
                    </span>
                  ),
                )}
                {token === "brand" && (
                  <span>버튼의 장식용 점에 적용됩니다.</span>
                )}
              </div>
              <a
                className={styles.compare}
                href={"/ko/ai-infra/review?" + params}
              >
                운영 화면과 Storybook 비교 <span>→</span>
              </a>
            </>
          ) : (
            <>
              <h2>토큰 기준값</h2>
              <div
                className={styles.swatch}
                style={{ backgroundColor: published }}
              />
              <code>
                --color-{token}　{published}
              </code>
              <p>
                영향 범위에서 컴포넌트를 펼치면 사용 기준과 구현 코드를 볼 수
                있습니다.
              </p>
              <button
                className={styles.compare}
                onClick={() => select("button-surface")}
              >
                검색 버튼 배경으로 화면 비교하기 →
              </button>
            </>
          )}
        </section>
      </div>
    </section>
  );
}
