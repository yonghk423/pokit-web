import type { chatStore } from "./guard";
import type { tokenCost } from "./model";

// One aggregate per chat. Only timings, counters and fixed labels can reach the log.
export class ChatMetrics {
  private start = performance.now();
  private dbMs = 0;
  private providerStart?: number;
  private providerMs?: number;
  private firstTokenMs?: number;
  private firstTextMs?: number;
  private model?: string;
  usage: ReturnType<typeof tokenCost> = null;

  measure(store: ReturnType<typeof chatStore>) {
    return async (operation: string, data: object) => {
      const before = performance.now();
      try {
        return await store(operation, data);
      } finally {
        this.dbMs += performance.now() - before;
      }
    };
  }

  begin(model: string) {
    this.model = model;
    this.providerStart = performance.now();
  }

  firstToken() {
    if (this.providerStart !== undefined)
      this.firstTokenMs ??= performance.now() - this.providerStart;
  }

  firstText() {
    this.firstTextMs ??= performance.now() - this.start;
  }

  end() {
    if (this.providerStart !== undefined)
      this.providerMs ??= performance.now() - this.providerStart;
  }

  report(outcome: "ok" | "error" | "limited" | "blocked" | "cancelled") {
    this.end();
    console.info(
      JSON.stringify({
        event: "village_ai",
        feature: "nana",
        outcome,
        model: this.model ?? null,
        db_ms: Math.round(this.dbMs),
        total_ms: Math.round(performance.now() - this.start),
        provider_first_ms:
          this.firstTokenMs === undefined
            ? null
            : Math.round(this.firstTokenMs),
        first_text_ms:
          this.firstTextMs === undefined ? null : Math.round(this.firstTextMs),
        provider_ms:
          this.providerMs === undefined ? null : Math.round(this.providerMs),
        usage: this.usage,
      }),
    );
  }
}
