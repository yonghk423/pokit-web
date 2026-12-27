import Link from "next/link";
import { Fragment } from "react";
import type { Locale } from "@/i18n/config";
import { withLocale } from "@/lib/locale-path";
import { cn } from "@/lib/cn";

type Section = "app" | "village" | "library";

export function DaylightLinks({
  locale,
  active,
  library = "Daylight Library",
  showVillage = true,
}: {
  locale: Locale;
  active?: Section;
  library?: string;
  showVillage?: boolean;
}) {
  const links = [
    { id: "app", label: "Daylight", href: withLocale(locale, "/app") },
    { id: "village", label: "Village", href: "/app/village" },
    { id: "library", label: library, href: withLocale(locale, "/app/library") },
  ].filter((link) => showVillage || link.id !== "village");

  return (
    <>
      {links.map(({ id, label, href }, index) => {
        const current = active === id;
        // Always clear the current discussion and any shared book URL when returning to the square.
        const NavigationLink = current && id === "village" ? "a" : Link;
        return (
          <Fragment key={id}>
            {index > 0 && (
              <span
                aria-hidden="true"
                className="px-0.5 font-sans text-sm text-ink/35 max-[760px]:hidden"
              >
                ·
              </span>
            )}
            <NavigationLink
              href={href}
              prefetch={(id === "village") !== (active === "village") ? false : undefined}
              aria-current={current ? "page" : undefined}
              aria-label={label}
              className={cn(
                "header-app-cta whitespace-nowrap rounded-full px-3.5 py-1.5 font-sans text-[0.78rem] font-semibold no-underline max-[760px]:px-2.5 max-[760px]:text-[0.7rem] max-[440px]:px-2",
                current
                  ? "border border-[#e5b4c0] bg-[#fae8ec] text-ink shadow-[0_2px_8px_rgba(157,63,87,0.14)]"
                  : "border border-ink/15 bg-white/80 text-ink hover:border-ink/30 hover:bg-white",
                !showVillage && current && "max-[760px]:hidden",
              )}
            >
              {id === "library" && showVillage && active !== "village" ? (
                <>
                  <span className="max-[381px]:hidden">{label}</span>
                  <span className="min-[381px]:hidden">Library</span>
                </>
              ) : (
                label
              )}
            </NavigationLink>
          </Fragment>
        );
      })}
    </>
  );
}
