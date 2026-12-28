import { useId, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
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

// Draw only the ink. An opaque mask fallback can cover the label in WebKit.
const menuFrame = (
  <svg viewBox="0 0 64 32" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor">
    <path
      d="M.7 1.7Q18 .1 37 1.2L62.9 .8Q62 16 63.1 30.8L39 30.5Q21 31.6 1 30.6L1.4 14Z"
      strokeWidth="1.35"
      vectorEffect="non-scaling-stroke"
    />
    <path d="M2 2.8 21 1M43 31.5l20-2" opacity=".55" vectorEffect="non-scaling-stroke" />
  </svg>
);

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
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  // Mount on first use and keep the current contents during collapse.
  const [panel, show] = useState<"menu" | "confirm">();

  function close() {
    trigger.current?.focus({ preventScroll: true });
    setExpanded(false);
  }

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
        ref={trigger}
        aria-label={t("menu")}
        aria-controls={panelId}
        aria-expanded={expanded}
        disabled={busy}
        onClick={() => {
          if (!expanded) show("menu");
          setExpanded(!expanded);
        }}
      >
        •••
      </button>
      <div id={panelId} className="village-menu-panel" inert={!expanded} aria-hidden={!expanded}>
        <div className="village-menu-clip">
          {panel && (
            <div className="village-options" data-confirm={panel === "confirm" || undefined}>
              {panel === "confirm" ? (
                <p role="alert">{t(note.mine ? "confirm" : "blockAsk")}</p>
              ) : note.mine ? (
                <PillButton
                  leadingIcon={menuFrame}
                  className="village-primary"
                  disabled={busy || locked || note.moderated}
                  onClick={() => perform(onEdit)}
                >
                  {t("edit")}
                </PillButton>
              ) : (
                <PillButton
                  leadingIcon={menuFrame}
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
                </PillButton>
              )}
              {panel === "menu" && (
                <PillButton leadingIcon={menuFrame} className="village-danger" disabled={busy} onClick={() => show("confirm")}>
                  {t(note.mine ? "remove" : "block")}
                </PillButton>
              )}
              <PillButton leadingIcon={menuFrame} disabled={busy} onClick={close}>
                {t("cancel")}
              </PillButton>
              {panel === "confirm" && (
                <PillButton leadingIcon={menuFrame} className="village-danger" disabled={busy} onClick={confirm}>
                  {t(note.mine ? "remove" : "block")}
                </PillButton>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
