import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/library-chat";

const api = "/api/library-chat";
const headers = { "x-library-chat": "1", "content-type": "application/json" };
export function useOperatorChat(active: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<"limited" | "failure" | null>(null);
  const [draft, setDraft] = useState("");
  const requestId = useRef<string | null>(null);
  useEffect(() => {
    if (!active || sending) return;
    let timer: ReturnType<typeof setTimeout>;
    let pending: AbortController | undefined;
    let latest: string | undefined;
    let oldest = 0;
    let delay = 15000;

    async function update() {
      clearTimeout(timer);
      pending?.abort();
      if (document.hidden) return;
      const request = new AbortController();
      pending = request;
      const cursor = latest && oldest + 7 * 86400000 > Date.now() ? latest : undefined;
      try {
        const response = await fetch(api, {
          headers: cursor ? { ...headers, "x-chat-latest": cursor } : headers,
          cache: "no-store",
          signal: request.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (request.signal.aborted) return;
        if (data.unchanged && cursor) {
          delay = Math.min(delay * 2, 120000);
        } else {
          const history: ChatMessage[] = data.messages;
          latest = history.at(-1)?.id;
          oldest = history.length ? Math.min(...history.map((m) => Date.parse(m.created_at))) : 0;
          setMessages(history);
          delay = 15000;
        }
        setStatus("ready");
        if (latest) timer = setTimeout(update, delay);
      } catch {
        if (!request.signal.aborted) setStatus("error");
      }
    }

    void update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      pending?.abort();
      document.removeEventListener("visibilitychange", update);
    };
  }, [active, sending, retry]);

  async function send(profile?: Record<string, unknown>): Promise<boolean> {
    if (sending || status !== "ready" || !draft.trim()) return false;
    setSending(true);
    setError(null);
    try {
      requestId.current ??= crypto.randomUUID();
      const res = await fetch(api, {
        method: "POST",
        headers,
        body: JSON.stringify({ body: draft.trim(), id: requestId.current, profile }),
      });
      if (!res.ok || (await res.json()).sent !== true) {
        setError(res.status === 429 ? "limited" : "failure");
        return false;
      }
      requestId.current = null;
      setDraft("");
      setStatus("loading");
      return true;
    } catch {
      setError("failure");
      return false;
    } finally {
      setSending(false);
    }
  }

  async function reset() {
    if (sending) return;
    setSending(true);
    try {
      const res = await fetch(api, { method: "DELETE", headers });
      if (!res.ok) throw new Error();

      setMessages([]);
      setError(null);
      setDraft("");
      requestId.current = null;
    } catch {
      setStatus("error");
    } finally {
      setSending(false);
    }
  }

  return {
    messages,
    status,
    sending,
    error,
    draft,
    refresh: () => setRetry((value) => value + 1),
    send,
    reset,
    edit: (text: string) => {
      requestId.current = null;
      setDraft(text);
      setError(null);
    },
  };
}
