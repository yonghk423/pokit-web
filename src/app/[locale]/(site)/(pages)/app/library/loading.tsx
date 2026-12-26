import { VillageSky } from "@/app/app/village/sky/village-sky";
import { ChartSkeleton } from "./library-skeleton";
import "./library.css";
import "./library-web.css";

export default function Loading() {
  return (
    <div className="library-canvas" aria-busy="true">
      <main className="library-root" data-webview="library" aria-hidden="true">
        <div className="library-main">
          <VillageSky initial embedded library locale="en" inert />
          <div className="h-12 bg-ink/5" />
          <div className="library-lines my-9" />
          <ChartSkeleton rail />
        </div>
      </main>
    </div>
  );
}
