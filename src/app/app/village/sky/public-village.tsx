import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { DaylightLinks } from "@/components/daylight-links";
import { PillLink } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import type { Note } from "../types";
import { GuestWindows } from "./guest-windows";
import { ReadingDesk, useRooms } from "./rooms";
import { cafeEntry, cafeUrl, shelf, type CafeStart } from "./shelf";
import { SkyTitle, VillageSky, useVillageSky } from "./village-sky";
import "./public-village.css";

type Props = {
  locale: Locale;
  inert: boolean;
  busy: boolean;
  languagePicker: ReactNode;
  posts: Note[];
  invitation: ReactNode;
  children: (reviews: Note[]) => ReactNode;
};

// The public view is mounted only after Visit has identified the browser.
// A shared book URL can change while the public feed stays mounted.
export function PublicVillage(props: Props) {
  const query = useSearchParams();
  const page = Number(query.get("page"));
  const until = Number(query.get("until"));
  const cafe =
    query.get("room") === "cafe"
      ? {
          book: cafeEntry(
            query.get("store") ?? undefined,
            query.get("book") ?? undefined,
          ),
          page: Number.isSafeInteger(page) && page > 0 ? page - 1 : 0,
          until: Number.isSafeInteger(until) && until > 0 ? until : undefined,
        }
      : undefined;

  return <PublicRooms key={query.toString()} {...props} cafe={cafe} />;
}

function PublicRooms({
  locale,
  inert,
  busy,
  languagePicker,
  posts,
  invitation,
  children,
  cafe,
}: Props & { cafe?: CafeStart }) {
  const sky = useVillageSky(true);
  const guest = !cafe;
  const rooms = useRooms({
    available: !guest,
    wide: sky,
    locale,
    monitor: false,
    onBrowse: () => window.location.assign("/app/village"),
    cafe,
  });
  const reviews = posts.filter(
    (post) => !post.moderated && post.entry?.book?.title && post.reason?.trim(),
  );
  const labels = shelf[locale];
  return (
    <>
      {sky && (
        <VillageSky
          locale={locale}
          rooms={rooms}
          guest={guest}
          inert={inert}
          languagePicker={languagePicker}
        />
      )}
      <main
        id="village-main"
        className="library-root village-browser-page public-village"
        data-surface="web"
        data-locale={locale}
        data-sky={sky || undefined}
        data-guest={guest || undefined}
        data-room={rooms.room}
        data-webview={!sky ? "village" : undefined}
        tabIndex={-1}
        inert={inert}
        aria-busy={busy}
        aria-label="Village"
      >
        <div role="navigation" aria-label="Daylight">
          <DaylightLinks locale={locale} active="village" />
        </div>
        {sky ? (
          <SkyTitle />
        ) : (
          <>
            <div className="webview-language">{languagePicker}</div>
            <VillageSky locale={locale} rooms={rooms} embedded inert={inert} />
          </>
        )}
        {guest ? (
          <>
            <div className="guest-entry">
              <h1 className="sr-only">Book Village</h1>
              <PillLink href={cafeUrl(locale, false)} prefetch={false}>
                {labels.enter[1]} <span aria-hidden="true">→</span>
              </PillLink>
            </div>
            <GuestWindows
              key={locale}
              locale={locale}
              shop={rooms.shop}
              posts={reviews}
            />
          </>
        ) : (
          <>
            <ReadingDesk state={rooms} locale={locale} posts={reviews} />
            {rooms.room === "cafe" && children(rooms.visible(reviews))}
            {invitation}
          </>
        )}
      </main>
    </>
  );
}
