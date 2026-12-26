import { useState } from "react";
import { site } from "@/config/site";
import type { Word } from "./copy";
import { key, type Visit as Session } from "./visit";
import type { Note } from "./types";

type Visit = Pick<Session, "has" | "post" | "run">;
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
    <details className="village-rules">
      <summary>{t("safety")}</summary>
      {naming && <p>{t("consent")} {t("rulesConsent")}</p>}
      <p>{t("rules")}</p>
      <p>{t("data")}</p>
      <p>{t("retention")}</p>
      <Contact visit={visit} t={t} />
    </details>
  );
}

export function PostMenu({
  note,
  visit,
  t,
  perform,
  busy,
  locked,
  onEdit,
  onHidden,
}: Props & {
  note: Note;
  locked: boolean;
  onEdit: () => Promise<void>;
  onHidden: (author?: string) => void;
}) {
  const [panel, show] = useState<"menu" | "confirm">();

  function confirm() {
    void perform(async () => {
      if (note.mine) {
        await visit.run("remove", {
          id: note.id,
          version: note.version,
          key: key(),
        });
        onHidden();
      } else {
        const result = await visit.run("block", { id: note.id });
        onHidden(result.blocked);
      }
    });
  }

  return (
    <div className="village-menu">
      <button
        type="button"
        aria-label={t("menu")}
        aria-expanded={!!panel}
        disabled={busy}
        onClick={() => show(panel ? undefined : "menu")}
      >
        •••
      </button>
      {panel && (
        <div className="village-options" data-confirm={panel === "confirm" || undefined}>
          {panel === "confirm" ? (
            <p role="alert">{t(note.mine ? "confirm" : "blockAsk")}</p>
          ) : note.mine ? (
            <button
              className="village-primary"
              disabled={busy || locked || note.moderated}
              onClick={() => perform(onEdit)}
            >
              {t("edit")}
            </button>
          ) : (
            <button
              className="village-primary"
              disabled={busy}
              onClick={() =>
                perform(async () => {
                  await visit.run("hide", { id: note.id });
                  onHidden();
                })
              }
            >
              {t("hide")}
            </button>
          )}
          {panel === "menu" && (
            <button className="village-danger" disabled={busy} onClick={() => show("confirm")}>
              {t(note.mine ? "remove" : "block")}
            </button>
          )}
          <button disabled={busy} onClick={() => show(undefined)}>
            {t("cancel")}
          </button>
          {panel === "confirm" && (
            <button className="village-danger" disabled={busy} onClick={confirm}>
              {t(note.mine ? "remove" : "block")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
