import { cn, monoContainer } from "@/lib/cn";
import styles from "./library.module.css";

export const resultGrid = "m-0 grid list-none grid-cols-2 gap-x-3.5 gap-y-6 p-0 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";

function Lines() {
  return <span className={styles.lines} />;
}

function Cards({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index}>
      <span className={styles.coverSlot}><span className={styles.blankCover} /></span>
      <Lines />
    </div>
  ));
}

export function ChartSkeleton({ sheet = false }: { sheet?: boolean }) {
  const chart = (
    <div className={cn(styles.chart, styles.skeleton)} aria-hidden="true">
      <div className={styles.lead}>
        <span className={styles.blankCover} />
        <Lines />
      </div>
      <div className={styles.ranking}>
        {Array.from({ length: 9 }, (_, index) => (
          <div className={styles.blankRank} key={index}>
            <span className={styles.thumbnail}><span className={styles.blankCover} /></span>
            <Lines />
          </div>
        ))}
      </div>
    </div>
  );
  if (!sheet) return chart;
  return (
    <div className={styles.chartSheet} aria-hidden="true">
      <div className={cn(styles.chartHeader, "h-11")}><Lines /></div>
      {chart}
    </div>
  );
}

export function RowSkeleton() {
  return <div aria-hidden="true" className={cn(styles.blankRow, styles.skeleton)}><Cards count={8} /></div>;
}

export function ShelvesSkeleton({ count }: { count: number }) {
  return (
    <div className={monoContainer} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.blankShelf}>
          <div className={cn(styles.shelfLabel, "py-3")}><Lines /></div>
          <RowSkeleton />
        </div>
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return <div aria-hidden="true" className={cn(resultGrid, styles.skeleton)}><Cards count={6} /></div>;
}
