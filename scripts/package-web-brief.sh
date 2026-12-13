#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/downloads .pokit-releases
version=$(node -p "require('./plugins/web-brief/.codex-plugin/plugin.json').version")
tmpdir="$(mktemp -d)"
trap 'rm -f "$tmpdir/web-brief.zip" "$tmpdir/plugin.zip"; rmdir "$tmpdir"' EXIT
# Explicit lists keep the local marketplace and the single-plugin review ZIP separate.
(
  cd plugins/web-brief
  zip -qX "$tmpdir/plugin.zip" .codex-plugin/plugin.json assets/pokit.png \
    skills/web-brief/SKILL.md skills/web-brief/agents/openai.yaml \
    skills/web-brief/references/brief.json skills/web-brief/references/example.json
)
zip -qX "$tmpdir/web-brief.zip" .agents/plugins/marketplace.json \
  plugins/web-brief/.codex-plugin/plugin.json plugins/web-brief/assets/pokit.png \
  plugins/web-brief/skills/web-brief/SKILL.md plugins/web-brief/skills/web-brief/agents/openai.yaml \
  plugins/web-brief/skills/web-brief/references/brief.json plugins/web-brief/skills/web-brief/references/example.json \
  docs/web-brief-install.md
mv "$tmpdir/plugin.zip" ".pokit-releases/web-brief-review-$version.zip"
mv "$tmpdir/web-brief.zip" public/downloads/web-brief.zip
