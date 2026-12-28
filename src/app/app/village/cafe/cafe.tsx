import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import { Reader } from "../sky/readers";
import type { Locale } from "../copy";
import { labels } from "./labels";
import { drinks, reactions, type Room, type Activity } from "./room";

const poses = [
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
const events = ["welcome", "applause", "toast"] as const;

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
  const [day, setDay] = useState(-1);
  const [today] = useState(() =>
    Math.floor((Date.now() + 9 * 3600000) / 86400000),
  );
  const event = today % events.length;
  const visitors = room?.visitors ?? [];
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
    room?.update(next);
    setPanel(undefined);
  }
  async function greet(i: number, daily = false) {
    setPanel(undefined);
    const sent = await room?.react(i).catch(() => false);
    if (sent && daily) setDay(today);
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
            {t("count")} ›
          </PillButton>
        ) : (
          <small role="status">
            {t(room === null ? "offline" : "connecting")}
          </small>
        )}
      </div>
      {room && (
        <div
          className="bc-guests"
          data-many={visitors.length > 5}
          data-columns={
            visitors.length === 6
              ? 3
              : [7, 8, 11, 12].includes(visitors.length)
                ? 4
                : 5
          }
        >
          {visitors.slice(0, 15).map((u, i) => (
            <PillButton
              leadingIcon={false}
              key={u.id}
              aria-label={name(i)}
              onClick={() => open(u.id)}
            >
              {portrait(i)}
              <small>{u.self ? t("me") : (u.name ?? "")}</small>
            </PillButton>
          ))}
        </div>
      )}
      {visitors.length > 15 && (
        <PillButton
          className="bc-more"
          leadingIcon={false}
          onClick={() => open()}
        >
          +{visitors.length - 15} ›
        </PillButton>
      )}
      <div className="bc-line">
        <PillButton
          leadingIcon={false}
          onClick={() => setPanel("mood")}
          disabled={!room}
        >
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
        <PillButton
          leadingIcon={false}
          onClick={() => setPanel("order")}
          disabled={!room}
        >
          {t("order")} ›
        </PillButton>
      </div>
      <div className="bc-line">
        <span>{t("event")}</span>
        <PillButton
          leadingIcon={false}
          disabled={!room || locked || day === today}
          onClick={() => greet(event + 1, true)}
        >
          {day === today ? "✓ " + t("done") : t(events[event]) + " ›"}
        </PillButton>
      </div>
      {profile && !locked && (
        <label className="bc-share">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => shareName(e.target.checked)}
          />{" "}
          {t("share")} · <bdi>{profile}</bdi>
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
        {panel === "hello" &&
          greetings.map((item, i) => (
            <PillButton
              key={item}
              leadingIcon={reactions[i]}
              onClick={() => greet(i)}
            >
              {t(item)}
            </PillButton>
          ))}
        {panel === "order" && (
          <>
            <p>{t("free")}</p>
            {menu.map((item, i) => (
              <PillButton
                key={item}
                leadingIcon={drinks[i]}
                onClick={() => update({ pose: i % 2 ? 5 : 2, drink: i })}
              >
                {t(item)}
              </PillButton>
            ))}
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
              onClick={() => update({ ...activity, pose: i })}
            >
              {t(status[i])}
            </PillButton>
          ))}
      </dialog>
    </section>
  );
}
