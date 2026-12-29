import { useEffect, useRef, useState } from "react";
import { PillButton } from "@/components/pill-button";
import {
  defaults,
  metrics,
  sources,
  type Setting,
  type Settings,
} from "@/lib/analytics/model";
import styles from "./analytics.module.css";

export function SettingsDialog({
  visitor,
  settings,
  close,
  save,
  busy,
  error,
}: {
  visitor?: boolean;
  settings: Settings;
  close: () => void;
  save: (settings: Settings) => void;
  busy: boolean;
  error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(settings);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function update(index: number, values: Partial<Setting>) {
    set({
      ...draft,
      widgets: draft.widgets.map((item, i) =>
        index === i ? { ...item, ...values } : item,
      ),
    });
  }
  function move(index: number, direction: number) {
    const widgets = [...draft.widgets];
    const [widget] = widgets.splice(index, 1);
    widgets.splice(index + direction, 0, widget);
    set({ ...draft, widgets });
  }
  return (
    <dialog
      className={styles.dialog}
      ref={ref}
      aria-labelledby="editTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
        }}
      >
        <header className={styles.row}>
          <h2 id="editTitle">대시보드 설정</h2>
          <PillButton disabled={busy} onClick={close}>
            취소
          </PillButton>
        </header>
        <div className={styles.scroller}>
          {!visitor && (
            <>
              <h3>Google Analytics 속성 ID</h3>
              <div className={styles.pair}>
                {(["app", "web"] as const).map((key) => (
                  <label key={key}>
                    {sources[key]} {key === "app" ? "· Daylight" : ""}
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[1-9][0-9]{3,13}"
                      placeholder="숫자로 입력"
                      value={draft[key]}
                      onChange={(e) =>
                        set({ ...draft, [key]: e.target.value.trim() })
                      }
                    />
                  </label>
                ))}
              </div>
              <small>
                속성을 바꾸면 다음 수집부터 적용돼요. Search Console은
                www.pokitstory.com에 연결해요.
              </small>
            </>
          )}
          <h3>지표 추가 및 관리</h3>
          {visitor ? (
            <p>표시할 지표와 순서, 차트 종류를 이 브라우저에만 저장해요.</p>
          ) : (
            <>
              <p>
                화면에서 빼도 분석과 알림은 별도로 유지돼요. 기존 리포트도
                남아요.
              </p>
              <p>
                직전 7일 값이 최소값 이상이면 증감 기준을 적용해요. 중요도 5가
                가장 높아요.
              </p>
            </>
          )}
          {draft.widgets.map((w, i) => {
            const [source, name, unit, description] = metrics[w.id];
            const title = sources[source] + " " + name;
            return (
              <fieldset
                key={w.id}
                aria-label={title}
                className={styles.setting}
              >
                <div className={styles.row}>
                  <div>
                    <small>{sources[source]}</small>
                    <h4>{name}</h4>
                  </div>
                  <div className={styles.group}>
                    {[-1, 1].map((direction) => (
                      <PillButton
                        leadingIcon={false}
                        key={direction}
                        aria-label={
                          title + (direction < 0 ? " 위로" : " 아래로")
                        }
                        disabled={!draft.widgets[i + direction]}
                        onClick={() => move(i, direction)}
                      >
                        {direction < 0 ? "↑" : "↓"}
                      </PillButton>
                    ))}
                  </div>
                </div>
                <small>{description}</small>
                <div className={styles.options}>
                  {(
                    [
                      ["visible", "화면 표시"],
                      ["ai", "AI 분석"],
                      ["alert", "화면 알림"],
                    ] as const
                  )
                    .filter(([key]) => !visitor || key === "visible")
                    .map(([key, label]) => (
                      <label key={key}>
                        <input
                          type="checkbox"
                          checked={w[key]}
                          onChange={(e) =>
                            update(i, { [key]: e.target.checked })
                          }
                        />
                        {label}
                      </label>
                    ))}
                </div>
                <div className={styles.inputs}>
                  <label>
                    차트
                    <select
                      value={w.chart}
                      onChange={(e) =>
                        update(i, { chart: e.target.value as Setting["chart"] })
                      }
                    >
                      <option value="line">추세선</option>
                      <option value="bar">막대</option>
                    </select>
                  </label>
                  {!visitor && (
                    <>
                      <label>
                        중요도
                        <select
                          value={w.priority}
                          onChange={(e) =>
                            update(i, { priority: Number(e.target.value) })
                          }
                        >
                          {[1, 2, 3, 4, 5].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        증감 ({w.id === "ctr" ? "%p" : "%"})
                        <input
                          required
                          type="number"
                          min=".01"
                          step=".01"
                          max="10000"
                          value={Number.isNaN(w.threshold) ? "" : w.threshold}
                          onChange={(e) =>
                            update(i, { threshold: e.target.valueAsNumber })
                          }
                        />
                      </label>
                      <label>
                        최소값 ({unit})
                        <input
                          required
                          type="number"
                          min="0"
                          max="1000000000"
                          value={Number.isNaN(w.minimum) ? "" : w.minimum}
                          onChange={(e) =>
                            update(i, { minimum: e.target.valueAsNumber })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              </fieldset>
            );
          })}
          <PillButton
            onClick={() => set({ ...draft, widgets: defaults().widgets })}
          >
            기본 지표로 되돌리기
          </PillButton>
        </div>
        <footer>
          {error && <p role="alert">{error}</p>}
          <div className={styles.row}>
            <small>
              {draft.widgets.filter((w) => w.visible).length}개 표시{" "}
              {visitor ? "" : "· 다음 분석부터 적용"}
            </small>
            <PillButton
              type="submit"
              className={styles.primary}
              disabled={busy}
            >
              {busy ? "저장 중" : visitor ? "내 화면에 적용" : "설정 저장"}
            </PillButton>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
