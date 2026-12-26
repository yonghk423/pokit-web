import { cn, monoContainer } from "@/lib/cn";
import "./library.css";

export const resultGrid = "library-result-grid m-0 grid list-none grid-cols-2 gap-x-3.5 gap-y-6 p-0 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";

function Lines() {
  return <span className="library-lines" />;
}

function Cards({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index}>
      <span className="library-cover-slot"><span className="library-blank-cover" /></span>
      <Lines />
    </div>
  ));
}

export function ChartSkeleton({ sheet = false, rail = false }: { sheet?: boolean; rail?: boolean }) {
  const chart = rail ? (
    <div className="library-chart-rail library-skeleton" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index}>
          <span className="library-rail-cover"><span className="library-blank-cover" /></span>
          <Lines />
        </div>
      ))}
    </div>
  ) : (
    <div className={cn("library-chart", "library-skeleton")} aria-hidden="true">
      <div className="library-lead">
        <span className="library-blank-cover" />
        <Lines />
      </div>
      <div className="library-ranking">
        {Array.from({ length: 9 }, (_, index) => (
          <div className="library-blank-rank" key={index}>
            <span className="library-thumbnail"><span className="library-blank-cover" /></span>
            <Lines />
          </div>
        ))}
      </div>
    </div>
  );
  if (!sheet) return chart;
  return (
    <div className="library-chart-sheet" aria-hidden="true">
      <div className={cn("library-chart-header", "h-11")}><Lines /></div>
      {chart}
    </div>
  );
}

export function RowSkeleton() {
  return <div aria-hidden="true" className={cn("library-blank-row", "library-skeleton")}><Cards count={8} /></div>;
}

export function ShelvesSkeleton({ count }: { count: number }) {
  return (
    <div className={monoContainer} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="library-blank-shelf">
          <div className={cn("library-shelf-label", "py-3")}><Lines /></div>
          <RowSkeleton />
        </div>
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return <div aria-hidden="true" className={cn(resultGrid, "library-skeleton")}><Cards count={6} /></div>;
}
