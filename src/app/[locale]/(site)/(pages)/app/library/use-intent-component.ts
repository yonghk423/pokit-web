import { useRef, useState } from "react";

// Only fetch code on intent. The caller still controls mounting and data access.
export function useIntentComponent<T>(load: () => Promise<T>) {
  const [component, setComponent] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);

  function preload() {
    if (pending.current || component) return;
    pending.current = true;
    setFailed(false);
    load().then(
      value => setComponent(() => value),
      () => {
        pending.current = false;
        setFailed(true);
      },
    );
  }

  return {
    component, failed, preload,
    intent: { onPointerEnter: preload, onPointerDown: preload, onFocus: preload },
  };
}
