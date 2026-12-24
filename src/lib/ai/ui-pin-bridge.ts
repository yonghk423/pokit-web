import { uiPinSchema, type UiPin } from "./ui-pin";

function labelFor(element: Element, legacy = false) {
  const heading = legacy ? null : element.querySelector("h1,h2,h3,h4,h5,h6");
  return (
    (
      (!legacy && element.getAttribute("data-pokit-pin-label")) ||
      element.getAttribute("aria-label") ||
      element.getAttribute("alt") ||
      element.getAttribute("placeholder") ||
      heading?.textContent ||
      element.textContent ||
      element.localName
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || element.localName
  );
}

export function connectUiPins(surface: "site" | "storybook") {
  const host = [window.parent, window.parent.parent].find((frame) => {
    try {
      return (
        frame !== window &&
        /^\/(ko|en|ja|zh-TW)\/ai-infra(?:\/review)?\/?$/.test(frame.location.pathname)
      );
    } catch {
      return false;
    }
  });
  if (!host) return;

  document.documentElement.dataset.pokitReview = "true";
  const listeners = new AbortController();
  const signal = listeners.signal;
  let selecting = false;
  let pin: UiPin | null = null;
  let target: Element | null = null;
  let marker: HTMLDivElement | null = null;
  let outline: HTMLDivElement | null = null;
  const root = () =>
    surface === "site"
      ? document.body
      : document.querySelector("#storybook-root");
  const context = () =>
    surface === "site"
      ? location.pathname
      : new URLSearchParams(location.search).get("id");
  const matchesContext = (anchor: UiPin) =>
    surface === "site"
      ? "page" in anchor && anchor.page === context()
      : "story" in anchor && anchor.story === context();
  const send = (type: string, value?: unknown) =>
    host.postMessage({ source: "pokit-ui-pin", type, value }, location.origin);

  function clearMarker() {
    marker?.remove();
    marker = null;
    outline?.remove();
    outline = null;
    target = null;
  }

  function draw() {
    if (!target?.isConnected) return clearMarker();
    const rect = target.getBoundingClientRect();
    if (!marker) {
      marker = document.createElement("div");
      marker.dataset.pokitPinMarker = "true";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = "1";
      outline = document.createElement("div");
      outline.dataset.pokitPinOutline = "true";
      outline.setAttribute("aria-hidden", "true");
      document.body.append(outline, marker);
    }
    marker.hidden =
      !rect.width ||
      !rect.height ||
      rect.bottom < 0 ||
      rect.right < 0 ||
      rect.top >= innerHeight ||
      rect.left >= innerWidth;
    marker.style.top =
      Math.min(
        innerHeight - marker.offsetHeight - 2,
        Math.max(2, rect.top - marker.offsetHeight / 2),
      ) + "px";
    marker.style.left =
      Math.min(
        innerWidth - marker.offsetWidth - 4,
        Math.max(4, rect.right - marker.offsetWidth / 2),
      ) + "px";
    if (outline) {
      outline.hidden = marker.hidden;
      Object.assign(outline.style, {
        top: rect.top + "px",
        left: rect.left + "px",
        width: rect.width + "px",
        height: rect.height + "px",
      });
    }
  }

  function setSelecting(value: boolean) {
    selecting = value;
    document.documentElement.style.cursor = value ? "crosshair" : "";
  }

  let resetPreview: (() => void) | undefined;

  function restore() {
    if (!pin || !matchesContext(pin)) return;
    resetPreview?.();
    resetPreview = undefined;
    const container = root();
    if (
      surface === "storybook" &&
      "story" in pin &&
      pin.story === "pokit-archive--browse" &&
      pin.preview &&
      container instanceof HTMLElement
    ) {
      const property = "--color-" + pin.preview.token;
      const original = container.style.getPropertyValue(property);
      container.style.setProperty(property, pin.preview.hex);
      resetPreview = () => container.style.setProperty(property, original);
    }
    if (pin.anchorId) {
      const anchors = Array.from(
        container?.querySelectorAll(`[data-pokit-pin-anchor="${pin.anchorId}"]`) ?? [],
      ).filter((element) => element.localName === pin?.tag && element.getClientRects().length);
      if (anchors.length !== 1) {
        clearMarker();
        send("missing");
        return;
      }
      showPin(anchors[0]);
      return;
    }
    let element = container;
    for (const index of pin.path ?? [])
      element = element?.children.item(index) ?? null;
    const { tag, label } = pin;
    const matches = (candidate: Element) =>
      labelFor(candidate) === label || labelFor(candidate, true) === label;
    if (!element || element.localName !== tag || !matches(element)) {
      const matching = Array.from(
        container?.getElementsByTagName(tag) ?? [],
      ).filter(
        (candidate) => matches(candidate) && candidate.getClientRects().length,
      );
      element = matching.length === 1 ? matching[0] : null;
    }
    if (!element) {
      clearMarker();
      send("missing");
      return;
    }
    showPin(element);
  }

  function showPin(element: Element) {
    target = element;
    element.scrollIntoView({ block: "center", inline: "nearest" });
    draw();
    send("restored", element.getBoundingClientRect().right);
  }

  function pick(event: MouseEvent | KeyboardEvent) {
    const container = root();
    const pageId = context();
    if (
      !selecting ||
      !container ||
      !pageId ||
      !(event.target instanceof Element)
    )
      return;
    const element =
      event.target.closest(
        "button,a,input,textarea,select,[role=button],label",
      ) ?? event.target;
    if (!container.contains(element) || container === element) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const path: number[] = [];
    let node = element;
    while (node !== container && node.parentElement) {
      path.unshift(Array.from(node.parentElement.children).indexOf(node));
      node = node.parentElement;
    }
    const archive = container.querySelector<HTMLElement>(
      "[data-pokit-pin-state]",
    );
    const params = archive
      ? new URLSearchParams(archive.dataset.pokitPinState)
      : null;
    const view = archive?.querySelector<HTMLElement>(
      "[data-pokit-view][aria-pressed=true]",
    )?.dataset.pokitView;
    if (view) params?.set("view", view);
    const state =
      surface === "site" ? location.search.slice(1) : params?.toString();
    if (state && state.length > 140) return send("unsupported");
    const next = uiPinSchema.safeParse({
      ...(surface === "site" ? { page: pageId } : { story: pageId }),
      ...(pin && "story" in pin && pin.story === pageId && pin.preview
        ? { preview: pin.preview }
        : {}),
      path,
      tag: element.localName,
      label: labelFor(element),
      width: innerWidth,
      ...(state && state.length <= 140 ? { state } : {}),
    });
    if (!next.success) return send("unsupported");
    setSelecting(false);
    clearMarker();
    pin = next.data;
    target = element;
    draw();
    send("picked", pin);
  }

  function onClick(event: MouseEvent) {
    if (selecting) return pick(event);
    if (surface !== "site" || !(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (!(link instanceof HTMLAnchorElement)) return;
    const destination = new URL(link.href, location.href);
    if (
      destination.origin === location.origin &&
      !/^\/[^/]+\/(?:ai|ai-infra)(?:\/|$)/.test(destination.pathname)
    )
      return;
    // Keep the review iframe on POKIT's content pages.
    if (
      !["http:", "https:"].includes(destination.protocol) ||
      destination.origin === location.origin
    ) {
      if (destination.origin === location.origin) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    window.open(destination.href, "_blank", "noopener,noreferrer");
  }

  addEventListener(
    "message",
    (event) => {
      if (
        event.origin !== location.origin ||
        event.source !== host ||
        event.data?.source !== "pokit-pin-host"
      )
        return;
      if (event.data.type === "select") {
        const hasCanvas = Boolean(root()?.childElementCount && context());
        setSelecting(hasCanvas);
        send(hasCanvas ? "selecting" : "docs");
        if (hasCanvas) window.focus();
      } else if (event.data.type === "restore") {
        const parsed = uiPinSchema.safeParse(event.data.value);
        if (parsed.success) {
          pin = parsed.data;
          restore();
        }
      } else if (event.data.type === "clear") {
        resetPreview?.();
        resetPreview = undefined;
        pin = null;
        setSelecting(false);
        clearMarker();
      } else if (event.data.type === "cancel") {
        setSelecting(false);
      }
    },
    { signal },
  );
  document.addEventListener("click", onClick, { capture: true, signal });
  document.addEventListener(
    "keydown",
    (event) => {
      if (!selecting) return;
      if (event.key === "Enter") pick(event);
      if (event.key === "Escape") {
        setSelecting(false);
        send("cancel");
      }
    },
    { capture: true, signal },
  );
  addEventListener(
    "scroll",
    () => {
      if (target) draw();
    },
    { capture: true, signal },
  );
  addEventListener(
    "resize",
    () => {
      if (target) draw();
    },
    { signal },
  );
  let renderedContext = context();
  function ready() {
    const current = context();
    if (pin && !matchesContext(pin)) {
      resetPreview?.();
      resetPreview = undefined;
      pin = null;
      clearMarker();
    }
    if (current !== renderedContext) setSelecting(false);
    renderedContext = current;
    if (
      surface === "site" ||
      document.querySelector("#storybook-root > *, #storybook-docs > *")
    )
      send("ready", current);
  }
  return {
    ready,
    dispose() {
      resetPreview?.();
      listeners.abort();
      delete document.documentElement.dataset.pokitReview;
      setSelecting(false);
      clearMarker();
    },
  };
}
