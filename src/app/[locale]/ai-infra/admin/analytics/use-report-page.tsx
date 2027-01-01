import { useState } from "react";
import { PillButton } from "@/components/pill-button";
import styles from "./analytics.module.css";

// Only the rows in a panel change. Keep the URL, chart and filters in place.
export function useReportPage(
  label: string,
  count: number,
  size: number,
  anchor = -1,
  filter = "",
) {
  const initialPage = Math.max(0, Math.floor(anchor / size));
  const [choice, setChoice] = useState({ filter, anchor, page: initialPage });
  // A selection made on the chart must also be visible in the adjacent list.
  if (choice.filter !== filter || choice.anchor !== anchor) {
    setChoice({
      filter,
      anchor,
      page: choice.filter === filter && choice.page === -1 ? -1 : initialPage,
    });
  }
  const pages = Math.ceil(count / size);
  const page = pages <= 1 ? 0 : Math.min(choice.page, pages - 1);
  const all = page === -1;
  const start = all ? 0 : page * size;
  const end = all ? count : Math.min(start + size, count);
  const move = (next: number) => setChoice({ filter, anchor, page: next });
  const controls = pages > 1 && (
    <div
      className={styles.pager}
      role="group"
      aria-label={label + " 페이지"}
      data-show-all={all}
    >
      <PillButton
        leadingIcon={false}
        disabled={page <= 0}
        onClick={() => move(page - 1)}
        aria-label={label + " 이전 페이지"}
      >
        이전
      </PillButton>
      <select
        aria-label={label + " 표시 범위"}
        value={page}
        onChange={(e) => move(Number(e.target.value))}
      >
        {Array.from({ length: pages }, (_, i) => {
          const first = i * size + 1;
          const last = Math.min(count, (i + 1) * size);
          return (
            <option key={i} value={i}>
              {first === last ? first : first + "–" + last} / {count}
            </option>
          );
        })}
        <option value={-1}>전체 보기 ({count})</option>
      </select>
      <PillButton
        leadingIcon={false}
        disabled={all || page === pages - 1}
        onClick={() => move(page + 1)}
        aria-label={label + " 다음 페이지"}
      >
        다음
      </PillButton>
    </div>
  );
  return { start, end, controls };
}
