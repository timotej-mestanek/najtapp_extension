# Project: Userscript Extension (Violentmonkey + React + Vite)

## Stack
- Vite + vite-plugin-monkey (already configured, do not modify without asking)
- React 18+ with createRoot
- TypeScript strict, pnpm

## DOM Rules (CRITICAL)
- ALWAYS use `waitForElement(selector, callback)` from `src/lib/dom.ts`
- NEVER use setInterval/setTimeout polling for elements
- NEVER use DOMSubtreeModified
- ALWAYS disconnect observer after finding the element
- ALWAYS create a new div mount point, NEVER mount React into existing page elements
- Use Shadow DOM variant (`mountReactWithShadow`) when style isolation is needed
- If host page is SPA: re-run waitForElement when mount point is removed

## React Rules
- Functional components + hooks only
- Read host page data via adapter functions in `src/lib/dom.ts`, not directly in components
- No global styles that could leak into host page

## Don'ts
- No new dependencies without asking
- No console.log in production (use `if (import.meta.env.DEV)`)
- No unsafeWindow without specific reason