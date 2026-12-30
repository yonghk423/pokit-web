import {
  dateIn,
  metrics,
  evidence,
  stale,
  type Board,
  type Report,
} from "./model";

export function candidates(board: Board, now: Date) {
  return board.settings.widgets
    .flatMap((w) => {
      const snapshot = board.snapshots[metrics[w.id][0]];
      if (
        !snapshot ||
        snapshot.error ||
        snapshot.warning ||
        stale(snapshot, now)
      )
        return [];
      const fact = evidence(snapshot, w.id, 7);
      if (
        !fact ||
        fact.value === null ||
        fact.previous === null ||
        fact.points.some((p) => p.value === null)
      )
        return [];
      const triggered =
        fact.change !== null &&
        fact.previous >= w.minimum &&
        Math.abs(fact.change) >= w.threshold;
      return [{ fact, setting: w, triggered }];
    })
    .sort(
      (a, b) =>
        b.setting.priority - a.setting.priority ||
        Math.abs(b.fact.change ?? 0) - Math.abs(a.fact.change ?? 0),
    );
}
// Thresholds are evaluated locally. No model calls or recommendations.
export function brief(board: Board, now = new Date()): Report {
  const alerts = candidates(board, now)
    .filter(({ setting, triggered }) => triggered && setting.alert)
    .map((r) => r.fact);
  return { day: dateIn("Asia/Seoul", now), time: now.toISOString(), alerts };
}
