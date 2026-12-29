import { useState } from "react";
import { fontVariables } from "@/lib/fonts";
import { coverImageUrl } from "@/sanity/image";
import { feed } from "./stories/site";
import { references } from "./references";
import s from "./handbook.module.css";

import { bookLink } from "./book-link";
const screens = [
  ["홈", "대표 글과 주간 피드", "home", "pokit-home--default"],
  [
    "모든 이야기",
    "검색 · 필터 · 보기 전환",
    "archive",
    "pokit-archive--browse",
  ],
  [
    "주간 브리핑",
    "요약과 원문 출처",
    "brief",
    "컴포넌트-편집-주간-브리핑--dedicated",
  ],
] as const;

export function Overview() {
  const [group, setGroup] = useState("전체");
  const [query, setQuery] = useState("");
  const items = Object.entries(references);
  const matches = items.filter(
    ([key, item]) =>
      (group === "전체" || group === item.group) &&
      [key, item.label, item.use]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const cover = coverImageUrl(feed[0].coverImage, 640, 430);
  return (
    <main
      className={["sb-unstyled", fontVariables, s.book, s.overview].join(" ")}
      lang="ko"
    >
      <header className={s.hero}>
        <div>
          <span className={s.eyebrow}>POKIT WEB　/　DESIGN SYSTEM</span>
          <h1>
            POKIT <em>Web</em>
            <br />
            디자인 시스템
          </h1>
          <p>
            실제 서비스 화면에서 컴포넌트의 쓰임을 살펴보고,
            <br className={s.wide} /> 상태별 동작과 구현 기준을 확인하세요.
          </p>
          <nav className={s.shortcuts} aria-label="기본 스타일">
            <a {...bookLink("pokit-tokens--tokens")}>색상</a>
            <a {...bookLink("pokit-type--scale")}>타이포그래피</a>
            <a {...bookLink("pokit-layout--grid-spec")}>레이아웃</a>
            <a {...bookLink("pokit-states--interaction")}>상태와 동작</a>
          </nav>
        </div>
        <div className={s.art} aria-hidden="true">
          <div
            className={s.photo}
            style={{
              backgroundImage: cover ? "url(" + cover + ")" : undefined,
            }}
          />
          <div className={s.letters}>Aa</div>
          <div className={s.swatches}>
            {["brand", "green", "pink-soft", "beige", "ink"].map((t) => (
              <i key={t} style={{ background: "var(--color-" + t + ")" }} />
            ))}
          </div>
          <div className={s.artButton}>모두 보기</div>
        </div>
      </header>
      <section>
        <h2>
          화면 패턴 <small>Patterns</small>
        </h2>
        <div className={s.patterns}>
          {screens.map(([title, note, key, id]) => (
            <a {...bookLink(id)} key={key}>
              <div className={s[key]} aria-hidden="true">
                {key === "home" ? (
                  <>
                    <b>
                      일상 루틴과 웰니스.
                      <br />
                      <em>포켓</em> 가이드.
                    </b>
                    <div style={{ backgroundImage: "url(" + cover + ")" }} />
                  </>
                ) : key === "archive" ? (
                  <>
                    <span>최신순　　오래된순</span>
                    <div>
                      {feed.slice(1, 4).map((f) => (
                        <i
                          key={f.slug}
                          style={{
                            backgroundImage:
                              "url(" +
                              coverImageUrl(f.coverImage, 240, 240) +
                              ")",
                          }}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <b>이번 주 웰니스 브리핑</b>
                    <div>01　오늘의 이야기</div>
                    <div>02　이번 주 실습</div>
                  </>
                )}
              </div>
              <strong>
                {title}
                <span aria-hidden="true">↗</span>
              </strong>
              <p>{note}</p>
            </a>
          ))}
        </div>
      </section>
      <section>
        <div className={s.row}>
          <h2>
            컴포넌트 <small>{items.length}</small>
          </h2>
          <input
            type="search"
            aria-label="컴포넌트 검색"
            placeholder="한글 또는 코드 이름 검색"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
        </div>
        <p className={s.hint}>
          항목을 열면 사용 기준과 상태별 예시가 나옵니다. ‘검토 양식 복사’로
          예시 링크와 확인할 내용을 함께 가져갈 수 있습니다.
        </p>
        <div className={s.filters}>
          {["전체", ...new Set(items.map(([, r]) => r.group))].map((name) => (
            <button
              key={name}
              aria-pressed={group === name}
              onClick={() => setGroup(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className={s.directory}>
          {matches.map(([name, item]) => (
            <a key={name} {...bookLink(item.id + "--docs")}>
              <strong>{item.label}</strong>
              <code>{name}</code>
              <span aria-hidden="true">→</span>
            </a>
          ))}
        </div>
        {!matches.length && (
          <p role="status">
            일치하는 항목이 없습니다.{" "}
            <button
              onClick={() => {
                setGroup("전체");
                setQuery("");
              }}
            >
              검색 초기화
            </button>
          </p>
        )}
      </section>
      <section>
        <h2>
          작업 자료 <small>Resources</small>
        </h2>
        <div className={s.links}>
          <a
            href="https://www.pokitstory.com/ko"
            target="_blank"
            rel="noreferrer"
          >
            POKIT 웹 ↗
          </a>
          <a
            href="https://www.figma.com/design/MB9vqRcxyJPtHCuLGnv17V/POKIT-Web-Design-System"
            target="_blank"
            rel="noreferrer"
          >
            Figma 원본 ↗
          </a>
          <a
            href="https://www.pokitstory.com/downloads/pokit-web.tokens.json"
            target="_blank"
            rel="noreferrer"
          >
            토큰 JSON ↗
          </a>
          <a
            href="https://github.com/yonghk423/pokit-web/blob/develop/docs/web-brief-install.md"
            target="_blank"
            rel="noreferrer"
          >
            Web Brief 설치 ↗
          </a>
        </div>
        <p>
          Figma 원본은 파일 접근 권한이 필요합니다. 웹의 토큰 변경은 디자인
          파일에 수동으로 반영합니다.
        </p>
      </section>
    </main>
  );
}
