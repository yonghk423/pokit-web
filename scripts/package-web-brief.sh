#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/downloads
# Fresh archives and an explicit allowlist prevent unrelated files being bundled.
target="public/downloads/web-brief.zip"
tmpdir="$(mktemp -d)"
trap 'rm -f "$tmpdir/web-brief.zip"; rmdir "$tmpdir"' EXIT
zip -qX "$tmpdir/web-brief.zip" \
  .agents/plugins/marketplace.json \
  plugins/web-brief/.codex-plugin/plugin.json \
  plugins/web-brief/skills/web-brief/SKILL.md \
  plugins/web-brief/skills/web-brief/agents/openai.yaml \
  plugins/web-brief/skills/web-brief/references/brief.json plugins/web-brief/skills/web-brief/references/example.json \
  docs/web-brief-install.md
mv "$tmpdir/web-brief.zip" "$target"
