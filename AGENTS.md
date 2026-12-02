# Notentracker project workflow

Use `design/figma.json` and `docs/Figma.md` to locate the authoritative design file and the central project plan. Before new visual design changes, read the relevant Figma page or explicitly provided frame and compare it with the current app. Preserve user edits in Figma and existing application behaviour and data. Explicit current user requirements take priority over older design references.

Figma edits do not automatically update the website. Implement reviewed design changes in code, run relevant checks and deploy within the user's authorized scope. For a separate new design iteration, prefer a feature branch and reviewable preview as described in the central project plan.

If Figma access is unavailable or rate-limited, state the limitation, do not claim a visual comparison or invent values, and continue independent functional work. Do not change subscriptions or overwrite the design file to work around access limits. Resolve known page IDs to current frames before relying on their contents.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
