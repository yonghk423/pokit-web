import { useEffect, useState, type RefObject } from "react";

// Native lazy loading alone fetches many pages of nested horizontal shelves.
// One shared observer admits each distant element once, including on fast swipes.
let observer: IntersectionObserver | undefined;
const pending = new WeakMap<Element, () => void>();

function observeOnce(element: Element, reveal: () => void) {
  observer ??= new IntersectionObserver((entries, instance) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      instance.unobserve(target);
      pending.get(target)?.();
      pending.delete(target);
    }
  }, { rootMargin: "240px 160px" });
  pending.set(element, reveal);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    pending.delete(element);
  };
}

export function useNearViewport(ref: RefObject<Element | null>, immediate = false) {
  const [visible, setVisible] = useState(immediate);
  useEffect(() => {
    if (visible || !ref.current) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    return observeOnce(ref.current, () => setVisible(true));
  }, [ref, visible]);
  return visible;
}
