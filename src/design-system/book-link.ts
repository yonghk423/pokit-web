// Keep the AI Infra host and the draft in its textarea intact when navigating.
export function bookLink(id: string) {
  return {
    href:
      "./index.html?path=/" +
      (id.endsWith("--docs") ? "docs" : "story") +
      "/" +
      encodeURIComponent(id),
    target: "_parent",
  };
}
