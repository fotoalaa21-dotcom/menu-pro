# Menu Pro — Design System

Single source of truth for **Menu Pro**'s existing visual tokens, typography, layout rhythm, and component conventions (grounded directly in `src/index.css` and `GEMINI.md`).

## 1. Brand Palette (`:root` in `src/index.css`)
| Token | Value | Primary Usage |
| :--- | :--- | :--- |
| `--brand-canvas` | `#f2f2f7` | App page canvas background |
| `--brand-surface` | `#ffffff` | Cards, panels, modals, tables |
| `--brand-surface-muted` | `#f8fafc` | Subtle toolbars, table headers, quiet secondary surfaces |
| `--brand-primary` | `#5A2D82` | Royal Plum — primary actions, focus outlines, active states |
| `--brand-primary-dark` | `#4a226d` | Hover state for primary Royal Plum buttons |
| `--brand-indigo` | `#4f46e5` | Secondary interactive accent & AI/smart actions |
| `--brand-accent` | `#f59e0b` | Amber Gold — highlights, featured accents |
| `--brand-accent-hover` | `#d97706` | Amber hover/active state |
| `--brand-emerald` | `#059669` | Confirm/import success actions & available status |
| `--brand-ink` | `#0f172a` | Primary heading and body text |
| `--brand-muted` | `#475569` | Secondary labels, subtitles, table headers |
| `--brand-border` | `#e2e8f0` | Hairline dividers and card borders |

## 2. Typography & Numerals
- **UI & Headings:** `'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif` (`--font-sans` / `--font-display`).
- **Codes, prices, counters, file formats:** `'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace` (`--font-mono`).
- **Numerals:** Always Western/Latin digits (`0-9`) with `font-variant-numeric: lining-nums tabular-nums` (enforced globally via `src/index.css` and `toLatinDigits` / `formatNumber` in `src/utils/formatters.ts`).
- **RTL Headings:** Keep `letter-spacing: 0` inside `[dir="rtl"]` (`h1`–`h4`).
- **Mobile Inputs:** `input`, `textarea`, and `select` (excluding checkbox/radio/range) must stay `>= 16px` below `768px` (`text-base sm:text-xs` or CSS base rule) to prevent iOS Safari auto-zoom.

## 3. Surfaces, Radius & Elevation
- **Main panels & inline cards:** `bg-white text-slate-900 rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6`.
- **Inner sub-cards / toolbars:** `bg-slate-50 rounded-2xl border border-slate-200 p-3.5`.
- **Inputs & controls:** `rounded-xl` or `rounded-lg`, `border border-slate-200`, focus ring `focus-visible:ring-2 focus-visible:ring-[#5A2D82]`.
- **Avoid:** Stacking conflicting classes (`border` + `border-2`, `shadow-xs` + `shadow-2xl`), heavy `shadow-2xl` on flat cards, or multi-color neon gradients on neutral surfaces.

## 4. Button Hierarchy
- **Primary Brand Action:** `bg-[#5A2D82] hover:bg-[#4A226D] text-white rounded-xl font-bold`.
- **Secondary / Smart Accent:** `bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold`.
- **Confirm / Commit Import:** `bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold`.
- **Quiet Neutral / Close:** `bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl font-bold`.
- **Outline Toggle / Filter:** `bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-xl font-bold`.
- **Destructive:** `text-rose-700 bg-rose-50 hover:bg-rose-100` (or `bg-rose-600 hover:bg-rose-700 text-white` inside explicit confirmation controls).

## 5. Icons, Contrast & Copy
- Use `lucide-react` icons consistently for controls, headers, and status indicators (avoid scattered decorative emojis in UI chrome).
- Maintain `>= 4.5:1` contrast for all readable text — never place light text (`text-white`, `text-indigo-300`, `text-amber-300`) on white/light backgrounds.
- Keep `prefers-reduced-motion: reduce` support active and rely on CSS `focus-visible` outlines.

## 6. RTL/LTR, Currency & BiDi Rules
- Auto-detect initial language (`ar` → RTL, `tr`/`en`/other → LTR); manual `localStorage` (`app_lang`) always overrides.
- Prefer logical CSS utilities (`start-*`, `end-*`, `ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`).
- Render currency symbols **after** amounts (`250 TL`, `50 $`, `40 €`) inside `<bdi dir="ltr">` when embedded in Arabic prose.
- Wrap measurements/extensions/units (`3 mm`, `50x70 cm`, `6 MB`, `PDF`) in `<bdi dir="ltr">`.
- Format all dates/times in **`Europe/Istanbul`** (`DEFAULT_TIMEZONE` in `src/utils/formatters.ts`).
