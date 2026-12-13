import { uiPinSchema, type UiPin } from "../src/lib/ai/ui-pin";

function labelFor(element: Element) {
  return (
    (
      element.getAttribute("aria-label") ||
      element.getAttribute("alt") ||
      element.getAttribute("placeholder") ||
      element.textContent ||
      element.localName
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || element.localName
  );
}

export function connectUiPins() {
  const host = [window.parent, window.parent.parent].find((frame) => {
    try {
      return (
        frame !== window &&
        /^\/(ko|en|ja|zh-TW)\/ai-infra\/?$/.test(frame.location.pathname)
      );
    } catch {
      return false;
    }
  });
  if (!host) return;

  let selecting = false;
  let pin: UiPin | null = null;
  let target: Element | null = null;
  let marker: HTMLDivElement | null = null;
  const root = () => document.querySelector("#storybook-root");
  const story = () => new URLSearchParams(location.search).get("id");
  const send = (type: string, value?: unknown) =>
    host.postMessage({ source: "pokit-ui-pin", type, value }, location.origin);

  function clearMarker() {
    marker?.remove();
    marker = null;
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
      Object.assign(marker.style, {
        position: "fixed",
        pointerEvents: "none",
        zIndex: "2147483647",
        padding: "0 7px",
        minHeight: "24px",
        border: "2px solid #fff",
        borderRadius: "999px",
        background: "#174d50",
        color: "#fff",
        boxShadow: "0 0 0 2px #174d50",
        font: "bold 14px/21px system-ui",
      });
      document.body.append(marker);
    }
    marker.hidden =
      !rect.width ||
      !rect.height ||
      rect.bottom < 0 ||
      rect.right < 0 ||
      rect.top >= innerHeight ||
      rect.left >= innerWidth;
    marker.style.top = Math.min(innerHeight - 25, Math.max(2, rect.top)) + "px";
    marker.style.left =
      Math.min(innerWidth - 25, Math.max(2, rect.right - 12)) + "px";
  }

  function setSelecting(value: boolean) {
    selecting = value;
    document.documentElement.style.cursor = value ? "crosshair" : "";
  }

  function restore() {
    if (!pin || pin.story !== story()) return;
    let element = root();
    for (const index of pin.path)
      element = element?.children.item(index) ?? null;
    if (
      !element ||
      element.localName !== pin.tag ||
      labelFor(element) !== pin.label
    ) {
      clearMarker();
      send("missing");
      return;
    }
    target = element;
    element.scrollIntoView({ block: "center", inline: "nearest" });
    draw();
    send("restored");
  }

  function pick(event: MouseEvent | KeyboardEvent) {
    const container = root();
    const storyId = story();
    if (
      !selecting ||
      !container ||
      !storyId ||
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
    const state = params?.toString();
    if (state && state.length > 140) return send("unsupported");
    const next = uiPinSchema.safeParse({
      story: storyId,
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

  addEventListener("message", (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== host ||
      event.data?.source !== "pokit-pin-host"
    )
      return;
    if (event.data.type === "select") {
      const hasCanvas = Boolean(root()?.childElementCount && story());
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
      pin = null;
      setSelecting(false);
      clearMarker();
    } else if (event.data.type === "cancel") {
      setSelecting(false);
    }
  });
  document.addEventListener("click", pick, true);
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
    true,
  );
  addEventListener(
    "scroll",
    () => {
      if (target) draw();
    },
    true,
  );
  addEventListener("resize", () => {
    if (target) draw();
  });
  let renderedStory = story();
  return () => {
    const current = story();
    if (pin?.story !== story()) {
      pin = null;
      clearMarker();
    }
    if (current !== renderedStory) setSelecting(false);
    renderedStory = current;
    if (document.querySelector("#storybook-root > *, #storybook-docs > *"))
      send("ready", current);
  };
}
