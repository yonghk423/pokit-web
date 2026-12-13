"use client";

import { useEffect, useState } from "react";
import { PillButton } from "@/components/pill-button";

export function Command({ label, value }: { label: string; value: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [status, setStatus] = useState("");
  return (
    <div className="space-y-3">
      <pre className="rounded-xl border border-ink/10 bg-white/60 p-4 text-sm leading-6 break-all whitespace-pre-wrap">
        <code>{value}</code>
      </pre>
      <div className="flex flex-wrap items-center gap-3">
        <PillButton
          disabled={!ready}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setStatus("복사했습니다.");
            } catch {
              setStatus("위 내용을 직접 선택해 복사하세요.");
            }
          }}
        >
          {label} 복사
        </PillButton>
        <span role="status" className="text-sm text-muted">
          {status}
        </span>
      </div>
    </div>
  );
}
