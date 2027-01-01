# Menu Pro — Engineering Checklists

Compact engineering checklists adapted from SDLC skill patterns and tailored to **Menu Pro** (`React 19 + Vite + Express + Firebase/Firestore`).

## 1. Define & Scope
- Confirm exact user goal, affected views (customer menu, tenant admin, SaaS super admin), and whether RTL/LTR (`ar` / `tr` / `en`) copy is needed.
- Verify no unintended changes to Firestore collections, `firestore.rules`, Firebase Auth, SSO, or payment flows.
- Reuse existing helpers before creating new ones (`src/utils/formatters.ts`, `src/utils/uiFeedback.ts`, `src/utils/menuChangelog.ts`, `src/lib/firebase.ts`).

## 2. Plan & Architecture
- Keep backend endpoints strictly behind `server.ts` with clear input validation, size caps, and fail-closed authorization (`verifyFirebaseBearerToken` / `authorizeSuperAdminOrOwnerRequest`).
- Keep UI changes scoped to modular components (`src/components/admin/*`, `src/components/saas/*`).
- Check mobile viewport impact (`>= 16px` inputs on mobile, logical CSS `start-*`/`end-*`/`ps-*`/`pe-*`, `safe-area-inset-bottom`).

## 3. Build & Data Hygiene
- Render Latin digits (`0-9`) using `toLatinDigits` / `formatNumber` / `formatPriceAfterAmount`.
- Place currency symbols after amounts (`250 TL`, `50 $`) inside `<bdi dir="ltr">` when embedded in Arabic prose.
- Strip invisible BiDi control characters (`stripBidiChars`) before saving user-supplied text to Firestore.
- Use safe React rendering (no unescaped HTML injection) and validate URL schemes (`http:`, `https:`, relative `/`, or safe base64 image data URIs).
- Never hardcode secrets, tokens, or admin credentials; read server secrets from `process.env`.

## 4. Verify Before Finishing
- Type checking: `npm run lint` (`tsc --noEmit`).
- Security rules check (if rules changed): `npm run lint:rules`.
- Unit & integration checks (when relevant): `npm test`.
- Secret leak check (when server/config changed): `npm run check:secrets`.
- Production build: `npm run build`.

## 5. Review & Common Guardrails
- **Excuse:** "It's a small route, auth isn't needed." → **Check:** Every mutation or resource-consuming route must verify authentication and enforce rate/size limits.
- **Excuse:** "We can skip checking mobile width." → **Check:** Confirm modals/drawers support `Escape`, backdrop click, scroll lock, and `390px` layout without horizontal overflow.
- **Excuse:** "Copy the component to make a quick variant." → **Check:** Reuse existing components and helpers cleanly.
- **Error Feedback:** Keep error toasts persistent until dismissed; auto-dismiss success/info toasts.
- **Firestore Quotas:** Always detach `onSnapshot` listeners on unmount and avoid unnecessary listeners on public views.

## 6. Ship & Document
- Record significant architecture choices, new routes, or resolved issues in `docs/PROJECT_MEMORY.md`.
- Keep `.env.example` updated with empty placeholder variable names (never real secrets) if new env vars are introduced.

## 7. UI Cleanup & Visual Hierarchy (Menu Pro Brand-Safe)
Ordered cleanup pass when auditing or polishing a screen — always preserving **Menu Pro**'s palette (`#5A2D82`, `#4A226D`, `#4F46E5`, `#F59E0B`, `#0F172A`, `#F2F2F7`) and `Cairo` / `IBM Plex Mono` typography:
1. **Contrast first:** Never render light text (`text-white`, `text-indigo-300`, `text-amber-300`) on light surfaces (`bg-white`, `bg-slate-50`), nor dark hover fills behind dark text (`text-slate-800 hover:bg-slate-700`). Keep body text `>= 4.5:1`.
2. **Spacing rhythm:** Keep padding, gaps, and section margins on Tailwind's consistent 4px scale (`p-4`, `p-6`, `gap-3`, `gap-4`, `space-y-4`, `space-y-6`). Avoid stacking conflicting utility classes (`border` + `border-2`, `shadow-xs` + `shadow-2xl`).
3. **Quiet chrome & single accent:** Use neutral surfaces (`bg-white`, `bg-slate-50`, `border-slate-200`) for containers and reserve brand accents (`#5A2D82`, `#4F46E5`, `#F59E0B`) for primary actions, selected states, and key highlights — avoid stacked neon/multi-color gradients or heavy `shadow-2xl` on flat cards.
4. **Icons & emojis:** Prefer uniform `lucide-react` icons for navigation, status, and buttons instead of scattered decorative emojis.
5. **Typography & copy:** Keep headings clearly weighted (`font-bold`/`font-black` with legible hierarchy), subtitles calm (`text-slate-600`), and badges restrained rather than shouting. Always use Western digits (`0-9`) with `tabular-nums`.

## 8. Minimalism & Reuse-First (YAGNI)
Keep changes small, clear, and easy to maintain:
- **Prefer reuse over creation:** Check existing utilities (`src/utils/*`), shared components (`src/components/common/*`), and server helpers (`server/*`) before writing a new one.
- **Smallest safe diff:** Fix the exact requested scope without refactoring unrelated working code or adding speculative options/abstractions.
- **Delete only when proven unused:** Remove dead code or duplicate styles only after verifying zero references across `src/`, `server.ts`, `server/`, and `tests/`.
- **Avoid extra dependencies:** Prefer native Web/Node APIs and already-installed packages before adding a new npm dependency.

## 9. Security Diff Review (Baseline & Trust Boundaries)
Run this read-only check on every significant diff touching `server.ts`, `server/*`, `firestore.rules`, auth, uploads, exports, or external links (baseline documented in `walkthrough.md`):
1. **Entry points & auth:** Does every new/changed route or mutation verify caller identity (`verifyFirebaseBearerToken` / `authorizeSuperAdminOrOwnerRequest` / `hasValidServerSecret`) and fail closed (`401`/`403`/`503`) when unauthenticated or unconfigured?
2. **Input & resource limits:** Are types, string lengths, file sizes, magic bytes/extensions, and rate limits (`FixedWindowRateLimiter` + `createRateLimitMiddleware`) enforced before heavy parsing or external API calls?
3. **Trust boundaries & sinks:**
   - No `dangerouslySetInnerHTML`, unescaped HTML template interpolation, or `javascript:` / unsafe `data:` URLs.
   - No path traversal when handling filenames (`path.basename` / in-memory buffers preferred).
   - No private keys, webhook secrets, or `firebase-adminsdk` values in `src/` or Git.
   - No blind trust of client-supplied payment/subscription activation (`HTTP 202` remains pending).
4. **Independent sanity check:** Before concluding a finding or approving a risky change, double-check reachability from an untrusted caller and confirm the fix doesn't break valid existing workflows.
5. **Logs & errors:** Use `logStructured` with `ERROR`/`WARNING`/`INFO` severity and never log raw tokens, passwords, full emails, or phone numbers.

## 10. Acceptance Gates & Re-verification (Substantial Tasks Only)
Apply these 3 lightweight discipline rules on multi-file, architectural, or risky changes — skip them for small copy/UI tweaks so workflows stay fast:
1. **Acceptance gates (`CHECK` + `EXPECT`):** Before executing a large task, list a short set of observable outcomes with the exact verification check (`CHECK`) and expected result (`EXPECT`) — never rely on a verbal "done".
2. **Full re-verify after the final edit:** Never reuse stale test/build output from earlier in the turn. After the last code change, re-run the relevant checks (`tsc --noEmit`, `npm test`, `npm run lint:rules`, `npm run build`, and concrete output checks like `dist/assets/` imports or live `curl` status when performance/routing changed).
3. **Explicit automated vs manual split:** Clearly state what was verified automatically and what still requires manual user confirmation (e.g., real mobile browser UX, visual layout polish, or production-domain behavior).
