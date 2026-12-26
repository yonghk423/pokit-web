"use client";

import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { PillButton, PillLink } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import { Street } from "./street";
import { Panorama } from "./panorama";
import { Interior } from "./interior";
import { Book, Coffee, Lamp } from "./table";
import { shelf } from "./shelf";
import type { Rooms } from "./rooms";
import "./sky.css";
import "./webview.css";
import "./night.css";

const desktop = "(min-width: 960px) and (min-height: 540px)";
const reduced = "(prefers-reduced-motion: reduce)";

function subscribe(resize: () => void) {
  const query = window.matchMedia(desktop);
  query.addEventListener("change", resize);
  return () => query.removeEventListener("change", resize);
}

export function useVillageSky(web: boolean) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(desktop).matches,
    () => false,
  );
  return web && wide;
}

const messages = {
  ko: {
    skip: "빌리지 본문으로 건너뛰기",
    pause: "움직임 멈추기",
    play: "움직임 재생",
    librarySkip: "서재 본문으로 건너뛰기",
    night: "밤으로 전환",
    day: "낮으로 전환",
    shops: ["오늘의 문장", "오늘의 커피"],
    doors: ["서점 문 열기", "카페 문 열기"],
    entries: [
      [
        "한 페이지를 접어 두면, 돌아갈 곳이 하나 생긴다.",
        "좋은 문장을 만나면 잠시 책 밖을 보게 된다.",
        "오래 간직한 책은 어느새 나의 일기가 된다.",
      ],
      [
        "시나몬을 살짝 뿌린 카푸치노",
        "레몬 껍질을 곁들인 에스프레소 로마노",
        "차가운 우유에 천천히 부은 더티 라테",
      ],
    ],
  },
  en: {
    skip: "Skip to Village content",
    pause: "Pause animation",
    play: "Play animation",
    librarySkip: "Skip to Library content",
    night: "Switch to night",
    day: "Switch to day",
    shops: ["Today’s line", "Today’s coffee"],
    doors: ["Open bookshop door", "Open café door"],
    entries: [
      [
        "Fold the corner of a page and you have somewhere to return to.",
        "A good sentence makes you look up from the page.",
        "Keep a book long enough and it becomes a diary.",
      ],
      [
        "A cappuccino dusted with cinnamon",
        "Espresso Romano with lemon peel",
        "A dirty latte poured over cold milk",
      ],
    ],
  },
  ja: {
    skip: "ビレッジの本文へ移動",
    pause: "動きを止める",
    play: "動きを再開",
    librarySkip: "ライブラリの本文へ移動",
    night: "夜に切り替え",
    day: "昼に切り替え",
    shops: ["今日の一文", "今日のコーヒー"],
    doors: ["書店の扉を開く", "カフェの扉を開く"],
    entries: [
      [
        "ページの角を折ると、帰る場所がひとつできる。",
        "いい一文に出会うと、本からふと顔を上げる。",
        "長く手元に置いた本は、いつしか自分の日記になる。",
      ],
      [
        "シナモンをふったカプチーノ",
        "レモンの皮を添えたエスプレッソ・ロマーノ",
        "冷たいミルクに注ぐダーティーラテ",
      ],
    ],
  },
  "zh-TW": {
    skip: "跳到村莊主要內容",
    pause: "暫停動畫",
    play: "播放動畫",
    librarySkip: "跳到書房主要內容",
    night: "切換到夜晚",
    day: "切換到白天",
    shops: ["今日一句", "今日咖啡"],
    doors: ["打開書店的門", "打開咖啡館的門"],
    entries: [
      [
        "摺起一角書頁，就多了一個可以回去的地方。",
        "讀到好句子，總會忍不住抬頭看一看。",
        "一本留在身邊夠久的書，終會成為自己的日記。",
      ],
      [
        "撒上少許肉桂粉的卡布奇諾",
        "搭配檸檬皮的羅馬濃縮咖啡",
        "緩緩注入冰牛奶的髒髒拿鐵",
      ],
    ],
  },
};

function preference(key: string) {
  try {
    return localStorage.getItem("village.sky." + key) === "1";
  } catch {
    return false;
  }
}
function remember(key: string, on: boolean) {
  try {
    localStorage.setItem("village.sky." + key, on ? "1" : "0");
  } catch {
    /* Optional in private browsing. */
  }
}

type SkyProps = {
  initial?: boolean;
  rooms?: Rooms;
  guest?: boolean;
  locale: Locale;
  inert?: boolean;
  library?: boolean;
  embedded?: boolean;
  bookshop?: boolean;
  cafeHref?: string;
  languagePicker?: ReactNode;
};

export function VillageSky({
  initial = false,
  locale,
  guest,
  inert = false,
  library = false,
  embedded = false,
  bookshop = false,
  rooms,
  cafeHref,
  languagePicker,
}: SkyProps) {
  const t = messages[locale];
  const scene = useRef<HTMLDivElement>(null);
  const [night, setNight] = useState(() => preference("night"));
  const [paused, setPaused] = useState(
    () => typeof window === "undefined" || window.matchMedia(reduced).matches,
  );
  const [teasers, setTeasers] = useState([false, false]);
  const room = rooms?.room;
  const open = room ? [false, room === "cafe"] : teasers;
  const [edition] = useState(() => {
    const now = new Date();
    const localDay =
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
    return localDay % t.entries[0].length;
  });
  useEffect(() => {
    const query = window.matchMedia(reduced);
    function change() {
      setPaused(query.matches);
    }
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (paused || inert || embedded || guest || room === "square") return;
    const root = scene.current!;
    let frame = 0;
    let x = 0,
      y = 0;
    function aim(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX / innerWidth - 0.5;
      y = event.clientY / innerHeight - 0.5;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        root.style.setProperty("--look-x", x.toFixed(3));
        root.style.setProperty("--look-y", y.toFixed(3));
      });
    }
    window.addEventListener("pointermove", aim);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", aim);
      root.style.removeProperty("--look-x");
      root.style.removeProperty("--look-y");
    };
  }, [paused, inert, embedded, guest, room]);
  return (
    <div
      ref={scene}
      className={embedded ? "village-sky webview-scene" : "village-sky"}
      role="group"
      lang={locale}
      aria-label={library ? "Daylight Library" : "Book Village"}
      data-night={!initial && night}
      data-guest={guest || undefined}
      data-place={room}
      data-bookshop={bookshop || undefined}
      data-paused={initial || paused || inert}
      inert={initial || inert}
    >
      {/* WebKit skips CSS colour functions on nested SVG images. Map the
          readers' luminance to the same two inks as the street instead. */}
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <filter id="village-reader-print" colorInterpolationFilters="sRGB">
            <feColorMatrix type="luminanceToAlpha" />
            <feComponentTransfer result="tone">
              <feFuncA type="linear" slope="1.35" intercept="-.2" />
            </feComponentTransfer>
            <feFlood floodColor="var(--color-village-blue)" result="ink" />
            <feFlood floodColor="var(--color-village-paper)" />
            <feComposite in2="tone" operator="in" />
            <feComposite in2="ink" operator="over" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
      </svg>
      {embedded ? (
        <>
          <SkyTitle library={library} />
          {library || room === "cafe" ? (
            <div className="webview-interior" key={room} aria-hidden="true">
              <Interior right={false} cafe={room === "cafe"} />
              <Interior right cafe={room === "cafe"} />
            </div>
          ) : (
            <Panorama doors={t.doors} />
          )}
        </>
      ) : (
        <>
          <a
            className="sky-skip"
            href={library ? "#library-main" : "#village-main"}
          >
            {library ? t.librarySkip : t.skip}
          </a>
          {guest ? (
            <Panorama doors={t.doors} />
          ) : (
            <div className="sky-table" aria-hidden="true" />
          )}
        </>
      )}
      {!initial && <div className="sky-controls [&>button>span]:hidden">
        <PillButton
          title={night ? t.day : t.night}
          aria-label={night ? t.day : t.night}
          onClick={() => {
            setNight(!night);
            remember("night", !night);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            {night ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
              </>
            ) : (
              <>
                <path d="M20.6 14.6A9 9 0 0 1 9.4 3.4a9 9 0 1 0 11.2 11.2Z" />
                <path d="M17 3v6m-3-3h6" />
              </>
            )}
          </svg>
        </PillButton>
        {languagePicker}
        {embedded && (
          <PillButton
            aria-label={paused ? t.play : t.pause}
            onClick={() => setPaused(!paused)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={paused ? "M8 4 20 12 8 20Z" : "M8 5v14M16 5v14"} />
            </svg>
          </PillButton>
        )}
      </div>}
      {(!embedded || guest) &&
        ([0, 1] as const).map((side) => {
          if (guest)
            return (
              <div
                className="sky-shop"
                key={side}
                data-side={side}
                aria-hidden="true"
              >
                <Lamp />
              </div>
            );
          const href = side === 1 ? cafeHref : undefined;
          const artwork = (
            <>
              <span
                key={bookshop ? "bookshop" : (room ?? "street")}
                className="room-scene"
              >
                {room === "cafe" || bookshop ? (
                  <Interior right={side === 1} cafe={room === "cafe"} />
                ) : (
                  <Street cafe={side === 1} />
                )}
              </span>
              {side === 0 ? (
                <Book
                  open={
                    rooms?.room
                      ? rooms.room === "cafe" && rooms.page % 2 === 0
                      : open[0]
                  }
                  paused={paused}
                />
              ) : (
                <Coffee />
              )}
              <span className="sky-sign">
                {href
                  ? shelf[locale].cafe
                  : room
                    ? open[side]
                      ? shelf[locale].reviews
                      : shelf[locale].enter[side]
                    : t.shops[side]}
                <svg
                  viewBox="0 0 16 16"
                  width="15"
                  height="15"
                  fill="none"
                  aria-hidden="true"
                  stroke="currentColor"
                  strokeWidth="1.3"
                >
                  <path
                    d={room || href ? "M1 8H14M9 3L14 8L9 13" : "M1 8H15"}
                  />
                  {!room && !href && !open[side] && <path d="M8 1V15" />}
                </svg>
              </span>
            </>
          );
          return (
            <div className="sky-shop" key={side} data-side={side}>
              <Lamp />
              {href ? (
                <PillLink
                  href={href}
                  prefetch={false}
                  onNavigate={(event) => {
                    // Apply the village's document policy, including for a direct café visit.
                    event.preventDefault();
                    window.location.assign(href);
                  }}
                >
                  {artwork}
                </PillLink>
              ) : (
                <button
                  type="button"
                  aria-expanded={room ? undefined : open[side]}
                  aria-controls={
                    room
                      ? room === "cafe" && side === 1
                        ? "room-reviews"
                        : "village-room"
                      : "sky-entry-" + side
                  }
                  onClick={async (event) => {
                    if (!rooms?.room)
                      return setTeasers((prev) =>
                        prev.map((show, i) => (i === side ? !show : show)),
                      );
                    if (!open[side]) {
                      const button = event.currentTarget;
                      if (button.dataset.opening) return;
                      if (room === "square" && !paused) {
                        button.dataset.opening = "true";
                        const door = button.querySelector(".sky-door");
                        const swing = door?.getAnimations?.()[0];
                        if (swing) await swing.finished.catch(() => {});
                        delete button.dataset.opening;
                        if (!button.isConnected || (door && !door.isConnected))
                          return;
                      }
                      return rooms.go(side === 0 ? "shop" : "cafe");
                    }
                    const target = document.getElementById("room-reviews");
                    target?.focus({ preventScroll: true });
                    target?.scrollIntoView({ block: "center" });
                  }}
                >
                  {artwork}
                </button>
              )}
              <div id={"sky-entry-" + side} className="sky-entry" role="status">
                {!rooms?.room && open[side] && t.entries[side][edition]}
              </div>
            </div>
          );
        })}
    </div>
  );
}

export function SkyTitle({ library = false }: Pick<SkyProps, "library">) {
  return (
    <div className="sky-title" lang="en">
      <svg
        width="62"
        height="34"
        viewBox="0 0 62 34"
        aria-hidden="true"
        stroke="currentColor"
        strokeWidth="1.45"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M31 15Q22 8 6 10V27Q19 24 31 31Q43 24 56 27V10Q40 8 31 15V31ZM3 14 1 30Q19 28 29 33H33Q47 28 61 30L59 14" />
        <path d="M10 15q13 -1 17 4M10 19q12 -1 17 4M36 18q5 -4 16 -4M36 22q7 -4 15 -4M31 7V1M24 8l-4 -5M38 8l4 -5" />
      </svg>
      <span>
        {library ? "Daylight" : "Book"} <i>{library ? "Library" : "Village"}</i>
      </span>
    </div>
  );
}
