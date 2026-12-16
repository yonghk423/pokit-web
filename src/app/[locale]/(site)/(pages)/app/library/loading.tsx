import { monoContainer } from "@/lib/cn";
import { ChartSkeleton, ShelvesSkeleton } from "./library-skeleton";
import styles from "./library.module.css";

export default function Loading() {
  return (
    <div className={styles.library} aria-busy="true">
      <div className={styles.main}>
        <div className={monoContainer} aria-hidden="true">
          <div className={styles.hero}><span className={styles.lines} /></div>
          <div className={styles.searchSlip}><span className={styles.lines} /></div>
        </div>
        <ChartSkeleton sheet />
        <ShelvesSkeleton count={1} />
      </div>
    </div>
  );
}
