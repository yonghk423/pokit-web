"use client";

import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import type { Locale } from "@/i18n/config";
import type { Entry, Note } from "../types";
import { cafeCopy } from "./cafe-copy";

const tracks = ["piano", "guitar", "jazz"] as const;
const languages = { ko: "ko-KR", en: "en-US", ja: "ja-JP", "zh-TW": "zh-TW" };

function reviewLanguage(text: string, locale: Locale) {
  if (/\p{Script=Hangul}/u.test(text)) return "ko-KR";
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja-JP";
  if (/\p{Script=Han}/u.test(text)) return locale === "ja" ? "ja-JP" : "zh-TW";
  if (/\p{Script=Latin}/u.test(text)) return "en-US";
  return languages[locale];
}

function Music({ locale, reading }: { locale: Locale; reading: boolean }) {
  const t = cafeCopy[locale];
  const player = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState("");
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [volume, setVolume] = useState(28);

  useEffect(() => {
    const audio = player.current!;
    const pause = () => audio.pause();
    window.addEventListener("pagehide", pause);
    return () => {
      window.removeEventListener("pagehide", pause);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, []);

  useEffect(() => {
    player.current!.volume = (volume / 100) * (reading ? 0.16 : 1);
  }, [volume, reading]);

  function play(audio: HTMLAudioElement) {
    setFailed(false);
    const src = audio.src;
    void audio.play().catch((error) => {
      // Changing tracks or pausing while the file loads interrupts play().
      if (audio.src === src && error.name !== "AbortError") setFailed(true);
    });
  }

  function choose(value: string) {
    const audio = player.current!;
    audio.pause();
    setPlaying(false);
    setFailed(false);
    setTrack(value);
    if (!value) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    audio.src = "/audio/cafe/" + value + ".mp3";
    play(audio);
  }

  return (
    <>
      <audio
        ref={player}
        loop
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className="font-serif text-xl">
          ♫
        </span>
        <span aria-hidden="true" className="shrink-0 font-semibold">
          BGM
        </span>
        <select aria-label={t.music} value={track} onChange={(e) => choose(e.target.value)}>
          <option value="">{t.off}</option>
          {tracks.map((id) => (
            <option key={id} value={id}>
              {t[id]}
            </option>
          ))}
        </select>
        <PillButton
          aria-label={playing ? t.pause : t.play}
          title={playing ? t.pause : t.play}
          className="cafe-toggle"
          disabled={!track}
          onClick={() => (playing ? player.current!.pause() : play(player.current!))}
        >
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="currentColor">
            <path d={playing ? "M3 2h3v12H3zm7 0h3v12h-3z" : "M3 1v14l11-7z"} />
          </svg>
        </PillButton>
        <input
          type="range"
          aria-label={t.volume}
          min="0"
          max="100"
          value={volume}
          aria-valuetext={volume + "%"}
          onChange={(e) => setVolume(e.target.valueAsNumber)}
          className="h-11 w-1/4 min-w-12 cursor-pointer accent-current"
        />
      </div>
      {failed && <span role="alert">{t.musicError}</span>}
    </>
  );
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

  return (
    <section className="cafe-audio" data-reviews={!!review || undefined} aria-label={t.music + " · " + t.listen}>
      <Music locale={locale} reading={reading} />
      {review && (
        <div className="flex min-w-0 items-center gap-2 border-t border-[var(--room-edge)] pt-1">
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
      )}
      {review && failed && <span role="alert">{t.voiceError}</span>}
    </section>
  );
}
