<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## POKIT UI work

For every UI or styling request, including small fixes, do this without waiting for a separate design request.

1. Before editing, run `npm run design:plan -- --snapshot "short UI intent in Korean or English"`. Summarize the intent yourself. Split independent controls into separate searches as needed. Keep private data out of the query. The command prints a local baseline path for this task.
2. Inspect the suggested imports, actual call sites, props, Storybook states and the relevant Next.js guide. Prefer composing an existing component, then extending a compatible variant. Use PillButton for an action and PillLink for navigation. Do not nest buttons inside ArticleCard. If no match fits, search src/components and the target feature before creating anything. Explain the missing behavior and document reusable additions in references.ts and Storybook.
3. Use theme tokens from src/app/globals.css. Run `npm run design:tokens` when the palette, import graph or adoption data changes. Run `npm run design:check` and `npm run design:review -- --baseline <printed-path>` before finishing. Without a snapshot, use `npm run design:review -- --base HEAD` for uncommitted work, or pass the PR merge base. Fix new errors and assess each suggestion. Verify affected UI at narrow and desktop widths and run `npm run test:storybook` for shared components.
4. Report what was reused or why it could not be reused, checks and remaining warnings. GitHub runs the same review on PRs. Do not send Slack messages without explicit approval. See docs/design-review.md.
