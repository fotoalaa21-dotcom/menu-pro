# Menu Pro — Engineering, UX & Security Standards

## 1. Brand & Identity
- Official platform name: **Menu Pro** (`package.json`: `menu-pro`).
- Primary palette: Royal Plum (`#5A2D82`), Dark Plum (`#4A226D`), Indigo (`#4F46E5`), Amber Gold (`#F59E0B`), Ink (`#0F172A`), Soft Canvas (`#F2F2F7`).
- Typography: `Cairo` / `Tajawal` for UI & headings, `IBM Plex Mono` for technical codes and counters.

## 2. Language, RTL/LTR & BiDi Rules
- Auto-detect first-visit language from `navigator.languages` / `navigator.language` (`ar` -> RTL, `tr` -> LTR, `en`/other -> LTR), with manual `localStorage` choice (`app_lang`) always taking priority.
- Prefer logical CSS utilities (`start-*`, `end-*`, `ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`) over physical `left-*`/`right-*`.
- Always render **Latin numerals (`0-9`)** via `toLatinDigits` / `ar-EG-u-nu-latn` and `font-variant-numeric: lining-nums tabular-nums`.
- Always display currency symbols **after** the numeric value (e.g., `1,250 TL`, `50 $`, `40 €`) inside `<bdi dir="ltr">` when embedded in Arabic prose.
- Wrap Latin dimensions/units (`3 mm`, `50x70 cm`, `350gr`) in `<bdi dir="ltr">` and strip invisible BiDi control chars (`stripBidiChars`) before persisting to Firestore.
- Unify date/time display to **`Europe/Istanbul`** (`DEFAULT_TIMEZONE` in `src/utils/formatters.ts`).

## 3. Mobile, Accessibility & Feedback UX
- Keep `input, textarea, select` at `>= 16px` on mobile (`max-width: 767px`) to prevent iOS Safari auto-zoom, and use `dir="ltr"` for `tel`, `email`, and `url` fields.
- Keep `MobileKeyboardNavBar` active on touch/mobile viewports with Previous / Next / Done, field counter, `inputMode`, `enterKeyHint`, and `safe-area-inset-bottom`.
- Support `Escape`, backdrop click, and body scroll lock on modals/dialogs.
- Keep `error` toasts persistent until manually closed; auto-dismiss `success`/`info` toasts centered on screen.
- Maintain skip link (`#main-content`), `scroll-padding-top`, `focus-visible` outlines, `prefers-reduced-motion`, and `loading="lazy" decoding="async"` on offscreen images.

## 4. Security & Firebase Protection Rules
- Never expose private API keys, webhook secrets, or `firebase-adminsdk`/`serviceAccount` credentials in frontend code or Git commits.
- Never alter Firestore collections, `firestore.rules`, Firebase Auth, SSO, or payment logic without explicit approval.
- Treat `HTTP 202` (`status: "pending"`) from subscription renewal endpoints as pending admin approval — never auto-activate locally.
- Exclude passwords, tokens, card details, phone numbers, emails, and identity numbers from temporary `sessionStorage` form drafts (`useSafeFormDraft`).

## 5. Reference Checklists & Project Memory
- Follow the visual tokens, button hierarchy, and contrast rules in `docs/DESIGN_SYSTEM.md`.
- Follow the SDLC, UI cleanup, minimalism, and security diff-review checklists in `docs/ENGINEERING_CHECKLISTS.md`.
- Consult and keep updated `docs/PROJECT_MEMORY.md` for architecture, key helpers, and major changes.

