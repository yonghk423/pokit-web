---
name: web-brief
description: Turn a web feature request into a Korean product brief, screen flow, component reuse analysis and acceptance checks grounded in the current website. Use for 웹 기능 기획서, 디자인 시스템 기반 기획, or POKIT AI Infra JSON export.
---

Work within the requested website. For pokit-web, scope the analysis to the editorial website and exclude mobile apps and their promotional screens. Do not implement the feature unless requested.

Inspect the nearest page, its imported components, styles and relevant route handlers. Compare actual props and behavior to the requested interaction. Identify what is already available, what must change and what requires a product decision. Treat unverified storage, identity, permissions and performance claims as open questions.

Use the review criteria in [references/brief.json](references/brief.json). In a human-facing brief, cite repository-relative paths for reuse decisions and call out mismatches. Write in the requester's language.

For POKIT AI Infra import, return a single JSON object following [references/example.json](references/example.json) with the requested content in Korean. Each list needs 1–6 entries, except reuse and additions which may be empty. Include 1–4 screens. Keep title and screen labels within 60 characters, actions within 32 and other text within 240. In pokit-web use only verified names from src/design-system/catalog.ts for reuse. Keep new components in additions. The example describes a proposal, not existing website behavior.
