import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import { Reader } from "../sky/readers";
import type { Locale } from "../copy";
import { labels } from "./labels";
import { drinks, reactions, type Room, type Activity } from "./room";

export const poses = [
  "browsing",
  "seated-reader",
  "seated-coffee",
  "neighbor",
  "standing-reader",
  "coffee-to-go",
] as const;
const status = [
  "browsing",
  "reading",
  "break",
  "browsing",
  "reading",
  "break",
] as const;
const menu = ["latte", "tea", "cocoa", "cookie"] as const;
const greetings = ["wave", "heart", "clap", "coffee"] as const;

export function Cafe({
  locale,
  room,
  waves,
  activity,
  change,
  share,
  shareName,
  profile,
  locked,
}: {
  locale: Locale;
  room: Room | null | undefined;
  waves: Record<string, number>;
  activity: Activity;
  change: (a: Activity) => void;
  share: boolean;
  shareName: (v: boolean) => void;
  profile: string;
  locked: boolean;
}) {
  const t = labels(locale);
  const [panel, setPanel] = useState<"people" | "order" | "hello" | "mood">();
  const [selected, select] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [suggestion] = useState(
    () => 1 + (Math.floor((Date.now() + 9 * 3600000) / 86400000) % 3),
  );
  // My seat is local and remains mounted while a new presence card is issued.
  // Counts and other people's seats come exclusively from the live connection.
  const self = room?.visitors.find((guest) => guest.self);
  const visitors = [
    { ...activity, self: true, id: self?.id ?? "", name: undefined },
    ...(room?.visitors.filter((guest) => !guest.self) ?? []),
  ];
  useEffect(() => {
    if (panel) {
      modal.current?.showModal();
      modal.current
        ?.querySelector('[data-selected="true"]')
        ?.scrollIntoView({ block: "nearest" });
    } else modal.current?.close();
  }, [panel, selected]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(""), 2800);
    return () => clearTimeout(id);
  }, [message]);
  function update(next: Activity) {
    change(next);
    setPanel(undefined);
  }
  async function greet(i: number) {
    setPanel(undefined);
    const sent = await room?.react(i).catch(() => false);
    setMessage(sent ? reactions[i] + " " + t(greetings[i]) : t("error"));
  }
  const open = (id = "") => {
    select(id);
    setPanel("people");
  };
  const name = (i: number) =>
    visitors[i].self
      ? t("me")
      : visitors[i].name ||
        t("guest") + " " + visitors[i].id.slice(0, 4).toUpperCase();
  const portrait = (i: number) => {
    const user = visitors[i];
    return (
      <span className="bc-portrait">
        <svg aria-hidden="true" viewBox="0 0 84 116">
          <Reader person={poses[user.pose]} x={42} floor={108} height={96} />
        </svg>
        {waves[user.id] !== undefined ? (
          <span className="bc-wave">{reactions[waves[user.id]]}</span>
        ) : user.drink >= 0 ? (
          <span className="bc-cup">{drinks[user.drink]}</span>
        ) : null}
      </span>
    );
  };
  return (
    <section className="bc-content" aria-label={t("cafe")}>
      <div className="bc-line">
        <b>{t("here")}</b>
        {room ? (
          <PillButton
            leadingIcon={<i className="bc-dot" />}
            onClick={() => open()}
          >
            {visitors.length}
            {t("count")}
            {visitors.length > 5 && " · " + t("all")} ›
          </PillButton>
        ) : (
          <small role="status">
            {t(room === null ? "offline" : "connecting")}
          </small>
        )}
      </div>
      <div className="bc-guests" data-scroll={visitors.length > 5}>
        {visitors.slice(0, 15).map((u, i) => (
          <PillButton
            leadingIcon={false}
            key={u.self ? "my-seat" : u.id}
            aria-label={
              u.self ? t("mood") + " · " + t(status[u.pose]) : name(i)
            }
            onClick={() => (u.self ? setPanel("mood") : open(u.id))}
          >
            {portrait(i)}
            <small>{u.self ? t("me") : (u.name ?? "")}</small>
          </PillButton>
        ))}
        {visitors.length > 15 && (
          <PillButton leadingIcon={false} onClick={() => open()}>
            +{visitors.length - 15} ›
          </PillButton>
        )}
      </div>
      <div className="bc-line">
        <PillButton leadingIcon={false} onClick={() => setPanel("mood")}>
          {t("mood")} · {t(status[activity.pose])} ›
        </PillButton>
        <PillButton
          className="bc-action"
          leadingIcon="👋"
          disabled={!room || locked}
          onClick={() => setPanel("hello")}
        >
          {t("hello")}
        </PillButton>
      </div>
      <div className="bc-line">
        <span>
          {drinks[activity.drink] ?? "☕"}　
          {activity.drink >= 0 ? t(menu[activity.drink]) : t("menu")}
        </span>
        <PillButton leadingIcon={false} onClick={() => setPanel("order")}>
          {t(activity.drink >= 0 ? "changeOrder" : "order")} ›
        </PillButton>
      </div>
      {profile && !locked && (
        <label className="bc-share">
          <span>
            {t("share")}
            <small>
              {share ? (
                <>
                  {t("visible")} · <bdi>{profile}</bdi>
                </>
              ) : (
                t("hidden")
              )}
            </small>
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label={t("share")}
            checked={share}
            onChange={(e) => shareName(e.target.checked)}
          />
        </label>
      )}
      <p role="status">{message}</p>
      <dialog
        ref={modal}
        aria-label={t(panel === "people" ? "here" : (panel ?? "cafe"))}
        onClose={() => setPanel(undefined)}
      >
        <div className="bc-line">
          <strong>{t(panel === "people" ? "here" : (panel ?? "cafe"))}</strong>
          <PillButton leadingIcon={false} onClick={() => setPanel(undefined)}>
            {t("close")} ×
          </PillButton>
        </div>
        {panel === "people" &&
          visitors.map((u, i) => (
            <div
              key={u.id}
              className="bc-line bc-person"
              data-selected={selected === u.id}
            >
              {portrait(i)}
              <bdi>{name(i)}</bdi>
              <small>{t(status[u.pose])}</small>
            </div>
          ))}
        {panel === "hello" && <p className="bc-note">{t("helloHint")}</p>}
        {panel === "hello" &&
          greetings.map((item, i) => (
            <PillButton
              key={item}
              leadingIcon={reactions[i]}
              onClick={() => greet(i)}
            >
              {t(item)}
              {i === suggestion && (
                <small className="bc-suggest">{t("today")}</small>
              )}
            </PillButton>
          ))}
        {panel === "order" && (
          <>
            <p>{t("free")}</p>
            {menu.map((item, i) => (
              <PillButton
                key={item}
                leadingIcon={drinks[i]}
                onClick={() => update({ ...activity, drink: i })}
              >
                {t(item)}
                {activity.drink === i && <span aria-hidden="true">✓</span>}
              </PillButton>
            ))}
            {activity.drink >= 0 && (
              <PillButton
                leadingIcon={false}
                onClick={() => update({ ...activity, drink: -1 })}
              >
                {t("putAway")}
              </PillButton>
            )}
          </>
        )}
        {panel === "mood" &&
          poses.map((item, i) => (
            <PillButton
              key={item}
              leadingIcon={
                <svg width="42" height="52" viewBox="0 0 84 116">
                  <Reader person={item} x={42} floor={108} height={96} />
                </svg>
              }
              aria-pressed={activity.pose === i}
              onClick={() => update({ ...activity, pose: i })}
            >
              {t(status[i])}
              {activity.pose === i && <span aria-hidden="true">✓</span>}
            </PillButton>
          ))}
      </dialog>
    </section>
  );
}
