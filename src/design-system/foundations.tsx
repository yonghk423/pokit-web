import tokens from "../../public/downloads/pokit-web.tokens.json";

export function Foundations() {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Object.entries(tokens.color).map(([name, { $value }]) => (
          <div key={name} className="min-w-0">
            <div
              aria-hidden
              className="mb-2 h-12 rounded-md border border-ink/15"
              style={{ backgroundColor: `var(--color-${name})` }}
            />
            <dt className="text-sm font-semibold break-words">{name}</dt>
            <dd className="text-xs text-muted">{$value.hex}</dd>
          </div>
        ))}
      </dl>
      <dl className="flex flex-wrap gap-6">
        {Object.entries(tokens.font).map(([name, { $value }]) => (
          <div key={name}>
            <dt className="text-xs text-muted">{name}</dt>
            <dd className={name === "serif" ? "font-serif" : "font-sans"}>
              {$value}
            </dd>
          </div>
        ))}
        {Object.entries(tokens.breakpoint).map(([name, { $value }]) => (
          <div key={name}>
            <dt className="text-xs text-muted">{name}</dt>
            <dd>{$value.value}px</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
