"use client";

import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import type { Entry, Note } from "../types";
import { cafeCopy } from "./cafe-copy";

const languages = { ko: "ko-KR", en: "en-US", ja: "ja-JP", "zh-TW": "zh-TW" };

function reviewLanguage(text: string, locale: Locale) {
  if (/\p{Script=Hangul}/u.test(text)) return "ko-KR";
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja-JP";
  if (/\p{Script=Han}/u.test(text)) return locale === "ja" ? "ja-JP" : "zh-TW";
  if (/\p{Script=Latin}/u.test(text)) return "en-US";
  return languages[locale];
}

export function CafeAudio({
  locale,
  reviews,
  onJoin,
}: {
  locale: Locale;
  reviews: Note[];
  onJoin?: (entry: Entry) => void;
}) {
  const t = cafeCopy[locale];
  const [picked, setPicked] = useState("");
  const review = reviews.find((note) => note.id === picked) ?? reviews[0];
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const stop = () => {
      if (!current.current) return;
      current.current = null;
      window.speechSynthesis.cancel();
      setReading(false);
    };
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [review?.id, review?.reason]);

  function listen() {
    if (current.current) {
      current.current = null;
      window.speechSynthesis.cancel();
      setReading(false);
      return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setFailed(true);
      return;
    }
    const voice = new SpeechSynthesisUtterance(review.reason);
    voice.lang = reviewLanguage(review.reason, locale);
    const local = window.speechSynthesis.getVoices().find((v) => v.localService && v.lang === voice.lang);
    if (local) voice.voice = local;
    const finish = (error: boolean) => {
      if (current.current !== voice) return;
      current.current = null;
      setReading(false);
      setFailed(error);
    };
    voice.onend = () => finish(false);
    voice.onerror = () => finish(true);
    setPicked(review.id);
    setFailed(false);
    setReading(true);
    current.current = voice;
    window.speechSynthesis.speak(voice);
  }

  if (!review) return null;

  return (
    <section className="cafe-audio" aria-label={t.listen}>
      <div className="flex min-w-0 items-center gap-2">
        <select
          aria-label={t.pick}
          value={review.id}
          onChange={(e) => {
            setPicked(e.target.value);
            setFailed(false);
          }}
        >
          {reviews.map((note) => (
            <option key={note.id} value={note.id}>
              {note.nickname} · {onJoin ? note.entry.book.title : note.reason.slice(0, 36)}
            </option>
          ))}
        </select>
        <PillButton onClick={listen}>{reading ? t.stop : t.listen}</PillButton>
        {onJoin && <PillButton onClick={() => onJoin(review.entry)}>{t.join}</PillButton>}
      </div>
      {failed && <span role="alert">{t.voiceError}</span>}
    </section>
  );
}
