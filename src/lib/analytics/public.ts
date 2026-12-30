import { defaults, sourceIds, type Board, type Snapshot } from "./model";

// Public readers see the aggregate reports. Keep Google IDs, workflow configuration
// and diagnostic text out of the public response, including the per-source copies.
export function publicBoard(board: Board): Board {
  const settings = defaults();
  settings.widgets = board.settings.widgets.map(({ id, visible, chart }) => ({
    ...settings.widgets.find((w) => w.id === id)!,
    visible,
    chart,
  }));
  const snapshots: Board["snapshots"] = {};
  for (const source of sourceIds) {
    const s = board.snapshots[source];
    if (!s) continue;
    const { checked, success, end, zone, data, ranks } = s;
    const snapshot: Snapshot = {
      source,
      checked,
      success,
      end,
      zone,
      property: "",
      data,
      ranks,
      ...(source === "web" && s.traffic && { traffic: s.traffic }),
    };
    if (s.error) snapshot.error = "최근 업데이트 지연";
    if (s.warning) snapshot.warning = "일부 집계 제한";
    snapshots[source] = snapshot;
  }
  return {
    visitor: true,
    settings,
    snapshots,
    reports: board.reports.map(({ day, time, alerts }) => ({
      day,
      time,
      alerts,
    })),
    google: false,
    scheduled: false,
  };
}
