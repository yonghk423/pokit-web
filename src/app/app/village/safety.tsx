import { useState } from "react";
import { site } from "@/config/site";
import type { Word } from "./copy";
import type { Visit } from "./visit";
import type { Note } from "./types";
import styles from "./village.module.css";

type Translate = (word: Word) => string;
type Props = {
  t: Translate;
  visit: Visit;
  busy: boolean;
  perform: (action: () => Promise<void>) => Promise<void>;
};

export function Contact({ visit, t }: { visit: Visit; t: Translate }) {
  return (
    <p>
      {t("contact")}{" "}
      {visit.has("support") ? (
        <button type="button" onClick={() => visit.post("support")}>
          {site.supportEmail}
        </button>
      ) : (
        site.supportEmail
      )}
    </p>
  );
}
export function Rules({ visit, t, naming }: { visit: Visit; t: Translate; naming?: boolean }) {
  return (
    <details className={styles.rules}>
      <summary>{t("safety")}</summary>
      {naming && <p>{t("consent")} {t("rulesConsent")}</p>}
      <p>{t("rules")}</p>
      <p>{t("data")}</p>
      <p>{t("retention")}</p>
      <Contact visit={visit} t={t} />
    </details>
  );
}

export function SafetyMenu({
  note,
  visit,
  t,
  perform,
  busy,
  onHidden,
}: Props & {
  note: Note;
  onHidden: (author?: string, reported?: boolean) => void;
}) {
  const [panel, show] = useState<"menu" | "post" | "nickname" | "block">();
  const [reason, choose] = useState("");
  function reset() {
    show(undefined);
    choose("");
  }
  function apply(action: "hide" | "block" | "report") {
    void perform(async () => {
      const result = await visit.run(action, {
        id: note.id,
        ...(action === "report" ? { kind: panel, reason } : {}),
      });
      reset();
      onHidden(result.blocked, action === "report");
    });
  }
  return (
    <div className={styles.menu}>
      <button
        aria-label={t("menu")}
        aria-expanded={!!panel}
        disabled={busy}
        onClick={() => (panel ? reset() : show("menu"))}
      >
        •••
      </button>
      {panel && (
        <div className={styles.options}>
          {panel === "menu" ? (
            <>
              <button disabled={busy} onClick={() => show("post")}>
                {t("reportPost")}
              </button>
              <button disabled={busy} onClick={() => show("nickname")}>
                {t("reportName")}
              </button>
              <button disabled={busy} onClick={() => apply("hide")}>
                {t("hide")}
              </button>
              <button disabled={busy} onClick={() => show("block")}>
                {t("block")}
              </button>
            </>
          ) : panel === "block" ? (
            <>
              <p>{t("blockAsk")}</p>
              <button disabled={busy} onClick={() => apply("block")}>
                {t("block")}
              </button>
            </>
          ) : (
            <>
              <strong>
                {t(panel === "post" ? "reportPost" : "reportName")}
              </strong>
              <select
                aria-label={t("reason")}
                value={reason}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="" disabled>
                  {t("reason")}
                </option>
                {(
                  ["personal", "threat", "abuse", "spam", "other"] as const
                ).map((code) => (
                  <option value={code} key={code}>
                    {t(code)}
                  </option>
                ))}
              </select>
              <button
                disabled={busy || !reason}
                onClick={() => apply("report")}
              >
                {t("send")}
              </button>
            </>
          )}
          <button disabled={busy} onClick={reset}>
            {t("cancel")}
          </button>
        </div>
      )}
    </div>
  );
}
