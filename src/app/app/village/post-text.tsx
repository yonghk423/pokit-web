import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import { isLocale, locales, localeToHtmlLang } from "@/i18n/config";
import { translate, type Locale } from "./copy";
import { names } from "./village-language";
import type { Note } from "./types";
import "./post-text.css";

type Props = {
  note: Note;
  locale: Locale;
  hidden?: boolean;
};

export function PostText(props: Props) {
  const { note, locale, hidden } = props;
  if (hidden || note.moderated || process.env.NEXT_PUBLIC_VILLAGE_TRANSLATION === "0")
    return <p className="village-reason" dir="auto">{note.reason}</p>;

  // Guest posts have no version. An edit, a feed refresh with changed text or
  // a language switch should discard the previous translation and its request.
  return <TranslatableText key={JSON.stringify([note.id, note.reason, locale])} {...props} />;
}

type Failure = "translationFailed" | "translationWait" | "translationMissing";

function TranslatableText({ note, locale }: Props) {
  const t = translate(locale);
  const [target, setTarget] = useState(locale);
  const [result, setResult] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Failure>();
  const translations = useRef(new Map<Locale, string>());
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  async function show(language: Locale) {
    request.current?.abort();
    request.current = null;
    const saved = translations.current.get(language);
    setResult(saved);
    setError(undefined);
    setPending(!saved);
    if (saved) return;

    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(note.reason));
      const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      if (controller.signal.aborted) return;
      const res = await fetch("/api/library-notes/v1/translate", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: note.id, target: language, hash }),
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await res.json();
      if (request.current !== controller) return;
      if (res.status === 429 || res.status === 409) setError("translationWait");
      else if (res.status === 404) setError("translationMissing");
      else if (!res.ok || typeof data.text !== "string" || !data.text.trim()) setError("translationFailed");
      else {
        translations.current.set(language, data.text);
        setResult(data.text);
      }
    } catch {
      if (request.current === controller) setError("translationFailed");
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return (
    <>
      <p className="village-reason" dir="auto" lang={result ? localeToHtmlLang(target) : undefined}
        aria-live="polite">{result ?? note.reason}</p>
      <div className="post-text-tools">
        <PillButton leadingIcon={false} aria-busy={pending} disabled={pending}
          onClick={() => result ? setResult(undefined) : void show(target)}>
          {pending ? t("translating") : result ? t("original") : t("translatePost")}
        </PillButton>
        <label className="post-text-target">
          {names[target]}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="m2.5 4 3.5 3.5L9.5 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <select value={target} aria-label={t("translationLanguage")}
            onChange={(event) => {
              const next = event.currentTarget.value;
              if (!isLocale(next) || next === target) return;
              setTarget(next);
              void show(next);
            }}>
            {locales.map(l => <option key={l} value={l} lang={localeToHtmlLang(l)}>{names[l]}</option>)}
          </select>
        </label>
        {result && <span>{t("translated")}</span>}
      </div>
      {error && <small role="status" className="post-text-error">{t(error)}</small>}
    </>
  );
}
