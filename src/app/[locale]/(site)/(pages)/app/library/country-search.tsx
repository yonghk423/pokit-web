import { useId, useMemo, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { countries } from "@/lib/library-chat";
import type { useChatCopy } from "./chat-copy";

const aliases: Record<string, string> = { KR: "한국", US: "usa", GB: "uk" };
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

export function CountrySearch({ locale, copy }: { locale: Locale; copy: ReturnType<typeof useChatCopy> }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [country, setCountry] = useState("");
  const [search, setSearch] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const open = search !== null;
  const entries = useMemo(() => {
    const local = new Intl.DisplayNames([locale], { type: "region" });
    const english = new Intl.DisplayNames(["en"], { type: "region" });
    return countries.map((code) => {
      const name = local.of(code) || code;
      return { code, name, local: normalize(name), english: normalize(english.of(code) || code) };
    }).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale]);
  const query = normalize(search ?? "");
  const options = query
    ? entries.filter((item) => item.code.toLowerCase() === query || aliases[item.code] === query ||
        item.local.includes(query) || item.english.includes(query))
      .sort((a, b) => Number(b.code.toLowerCase() === query) - Number(a.code.toLowerCase() === query))
    : [{ code: "", name: copy.skip }, ...entries];

  function choose(code: string) {
    setCountry(code);
    input.current?.blur();
  }

  return (
    <div className="col-span-2 min-w-0">
      <label htmlFor={id}>{copy.country}</label>
      <input type="hidden" name="country" value={country} />
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-ink/20 bg-white/75 px-2 focus-within:border-(--guide-accent)">
        <svg viewBox="0 0 20 20" className="size-4 shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="8" cy="8" r="6" /><path d="m12.5 12.5 5.5 5.5" />
        </svg>
        <input
          id={id}
          ref={input}
          type="search"
          role="combobox"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-autocomplete="list"
          aria-controls={id + "-countries"}
          aria-expanded={open}
          aria-activedescendant={active >= 0 ? id + "-" + active : undefined}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
          placeholder={copy.searchCountry}
          value={search ?? entries.find((item) => item.code === country)?.name ?? ""}
          onFocus={() => setSearch("")}
          onBlur={() => { setSearch(null); setActive(-1); }}
          onChange={(e) => { setSearch(e.target.value); setActive(-1); }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
            } else if (e.key === "Enter") {
              e.preventDefault();
              const option = options[active] ?? (query ? options[0] : undefined);
              if (option) choose(option.code);
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!options.length) return;
              const next = Math.max(0, Math.min(options.length - 1, active + (e.key === "ArrowUp" ? -1 : 1)));
              setActive(next);
              document.getElementById(id + "-" + next)?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      {open && (
        <div key={query} className="library-scrollbar mt-1 max-h-40 overflow-y-auto overscroll-contain rounded-xl bg-white/80">
          <div role="listbox" id={id + "-countries"} aria-label={copy.country}>
            {options.map(({ code, name }, index) => (
              <div
                key={code}
                id={id + "-" + index}
                role="option"
                aria-selected={country === code}
                className="flex min-h-11 cursor-pointer items-center gap-2 px-3 hover:bg-(--guide-mint) data-[active=true]:bg-(--guide-mint)"
                data-active={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(code)}
              >
                {name}
                {country === code && <span aria-hidden="true">✓</span>}
              </div>
            ))}
          </div>
          {!options.length && <p role="status" className="m-0 p-3 text-muted">{copy.noCountry}</p>}
        </div>
      )}
    </div>
  );
}
