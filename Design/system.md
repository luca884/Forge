# Forge Design System

Production snapshot of **Cuaderno**, including the Inicio hub and the current navigation. UI examples retain Forge’s Spanish labels.

## Provenance

- `src/styles.css` is authoritative for custom properties and theme scopes; `tailwind.config.js` maps them to semantic utilities (space-separated RGB channels with an alpha value, except the fixed accent tint).
- `src/app/core/appearance/appearance.service.ts` applies the resolved theme and chosen accent. The app defaults to **Sistema + Cobalto**; bare CSS defaults to light + cobalt.
- Component behavior and visual recipes come from the component sources named below. `android/app/src/main/assets/public/styles-BXSCLMH6.css` is a read-only cross-check and confirms the compiled values of the two empty-state spacing utilities; it does not override active source.
- `Design/Forge/tokens.css` is the older prototype. Its warm-neutral/Brasa palette, Geist stacks and elevation recipes are not active Cuaderno tokens.

Counts below are documented table rows; scoped declarations count once per scope. Spacing entries are observed values, not custom properties.

## Colors

44 declarations across 13 custom-property names. Wrap the channel tokens in `rgb(var(--…))`. A soft accent uses `rgb(var(--color-accent) / var(--color-accent-soft-alpha))`.

| Token | Value | Scope | Usage | Source path |
| --- | --- | --- | --- | --- |
| `--color-page` | `246 246 244` | Light / root | App canvas and safe areas | `src/styles.css` |
| `--color-surface` | `255 255 255` | Light / root | Cards, controls and navigation surface | `src/styles.css` |
| `--color-line` | `228 228 224` | Light / root | Default divider and decorative border | `src/styles.css` |
| `--color-line-soft` | `238 238 234` | Light / root | Subtle separators and skeleton highlight | `src/styles.css` |
| `--color-ink` | `17 17 19` | Light / root | Primary text and icons | `src/styles.css` |
| `--color-ink-2` | `91 91 96` | Light / root | Secondary text and icons | `src/styles.css` |
| `--color-dash` | `210 210 204` | Light / root | Dashed separators and outlines | `src/styles.css` |
| `--color-empty` | `236 236 232` | Light / root | Empty-state icon tile and skeleton base | `src/styles.css` |
| `--color-danger` | `198 40 40` | Light / root | Destructive actions and validation text | `src/styles.css` |
| `--color-accent-soft-alpha` | `0.08` | Light / root | Fixed opacity for the accent tint | `src/styles.css` |
| `--color-page` | `15 15 17` | Dark | App canvas and safe areas | `src/styles.css` |
| `--color-surface` | `24 24 27` | Dark | Cards, controls and navigation surface | `src/styles.css` |
| `--color-line` | `42 42 47` | Dark | Default divider and decorative border | `src/styles.css` |
| `--color-line-soft` | `34 34 38` | Dark | Subtle separators and skeleton highlight | `src/styles.css` |
| `--color-ink` | `237 237 234` | Dark | Primary text and icons | `src/styles.css` |
| `--color-ink-2` | `161 161 168` | Dark | Secondary text and icons | `src/styles.css` |
| `--color-dash` | `58 58 64` | Dark | Dashed separators and outlines | `src/styles.css` |
| `--color-empty` | `38 38 43` | Dark | Empty-state icon tile and skeleton base | `src/styles.css` |
| `--color-danger` | `248 113 113` | Dark | Destructive actions and validation text | `src/styles.css` |
| `--color-accent-soft-alpha` | `0.16` | Dark | Fixed opacity for the accent tint | `src/styles.css` |
| `--color-accent` | `43 89 255` | Light · Cobalto | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `43 89 255` | Light · Cobalto | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Light · Cobalto | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `255 90 31` | Light · Naranja | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `255 90 31` | Light · Naranja | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Light · Naranja | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `15 157 118` | Light · Verde | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `15 157 118` | Light · Verde | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Light · Verde | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `17 17 19` | Light · Tinta | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `17 17 19` | Light · Tinta | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Light · Tinta | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `43 89 255` | Dark · Cobalto | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `124 152 255` | Dark · Cobalto | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Dark · Cobalto | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `255 90 31` | Dark · Naranja | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `255 153 116` | Dark · Naranja | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Dark · Naranja | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `15 157 118` | Dark · Verde | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `106 194 170` | Dark · Verde | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `255 255 255` | Dark · Verde | Foreground on the solid accent; check the pairing | `src/styles.css` |
| `--color-accent` | `237 237 234` | Dark · Tinta | Brand fill and accent border | `src/styles.css` |
| `--color-accent-ink` | `244 244 242` | Dark · Tinta | Accent foreground; check the pairing | `src/styles.css` |
| `--color-accent-on` | `17 17 19` | Dark · Tinta | Foreground on the solid accent; check the pairing | `src/styles.css` |

Use ink/ink-2 for readable text and treat line colors as decorative separators, not as the sole indicator of control boundaries or states. The source assigns white text to the solid Naranja and Verde accents, but neither pairing meets AA for normal text; do not use those pairs for normal-size labels. Check accent-ink against its actual background as well. The board uses Cobalto for labeled actions and displays the other raw channels as unlabeled swatches with adjacent ink text.

## Typography

32 declarations: two font stacks and ten styles with size, line height and tracking. Source weights are 600 for display, headings and micro; 500 for caption; and 400 for body. Display styles use tabular figures and `ss01`; use `.t-num` for tabular/alternate figures and `.t-mono` for monospaced readings. The offline board omits the production font files and uses the system fallbacks from the declared stacks.

| Token | Value | Usage | Source path |
| --- | --- | --- | --- |
| `--font-sans` | `'Inter Tight', -apple-system, BlinkMacSystemFont, system-ui, sans-serif` | UI and reading | `src/styles.css` |
| `--font-mono` | `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` | Technical labels and measurements | `src/styles.css` |
| `--t-display-xl` | `96px` | Extra-large display size | `src/styles.css` |
| `--lh-display-xl` | `96px` | Extra-large display line height | `src/styles.css` |
| `--tr-display-xl` | `-0.04em` | Extra-large display tracking | `src/styles.css` |
| `--t-display` | `64px` | Display size | `src/styles.css` |
| `--lh-display` | `64px` | Display line height | `src/styles.css` |
| `--tr-display` | `-0.035em` | Display tracking | `src/styles.css` |
| `--t-h1` | `32px` | Page heading size | `src/styles.css` |
| `--lh-h1` | `38px` | Page heading line height | `src/styles.css` |
| `--tr-h1` | `-0.025em` | Page heading tracking | `src/styles.css` |
| `--t-h2` | `24px` | Section heading size | `src/styles.css` |
| `--lh-h2` | `30px` | Section heading line height | `src/styles.css` |
| `--tr-h2` | `-0.02em` | Section heading tracking | `src/styles.css` |
| `--t-h3` | `19px` | Card heading size | `src/styles.css` |
| `--lh-h3` | `26px` | Card heading line height | `src/styles.css` |
| `--tr-h3` | `-0.015em` | Card heading tracking | `src/styles.css` |
| `--t-body-lg` | `17px` | Large body size | `src/styles.css` |
| `--lh-body-lg` | `24px` | Large body line height | `src/styles.css` |
| `--tr-body-lg` | `-0.005em` | Large body tracking | `src/styles.css` |
| `--t-body` | `15px` | Body size | `src/styles.css` |
| `--lh-body` | `22px` | Body line height | `src/styles.css` |
| `--tr-body` | `0` | Body tracking | `src/styles.css` |
| `--t-body-sm` | `13px` | Small body size | `src/styles.css` |
| `--lh-body-sm` | `18px` | Small body line height | `src/styles.css` |
| `--tr-body-sm` | `0` | Small body tracking | `src/styles.css` |
| `--t-caption` | `12px` | Caption size | `src/styles.css` |
| `--lh-caption` | `16px` | Caption line height | `src/styles.css` |
| `--tr-caption` | `0` | Caption tracking | `src/styles.css` |
| `--t-micro` | `11px` | Uppercase micro label size | `src/styles.css` |
| `--lh-micro` | `14px` | Uppercase micro label line height | `src/styles.css` |
| `--tr-micro` | `0.06em` | Uppercase micro label tracking | `src/styles.css` |

## Spacing

8 observed steps; no shared spacing custom properties are declared. Keep the touch-area rule separate from visible spacing: `.touch-target` expands hits to at least 44 × 44 px; `.touch-target-y` expands height only for adjacent segments (`src/styles.css`).

| Value | Observed usage | Source path |
| --- | --- | --- |
| `4px` | Header top padding | `src/app/core/shared/ui/page-header/page-header.component.ts` |
| `6px` | Header title offset; bottom-nav top padding | `src/app/core/shared/ui/page-header/page-header.component.ts`; `src/app/shell/navigation/bottom-nav.component.ts` |
| `8px` | Header action gap; bottom-nav horizontal padding | `src/app/core/shared/ui/page-header/page-header.component.ts`; `src/app/shell/navigation/bottom-nav.component.ts` |
| `12px` | Header bottom padding | `src/app/core/shared/ui/page-header/page-header.component.ts` |
| `16px` | Default card padding | `src/app/core/shared/ui/card/card.component.ts` |
| `20px` | Header horizontal padding | `src/app/core/shared/ui/page-header/page-header.component.ts` |
| `1.5rem` | Empty-state horizontal padding (`px-6`) | `src/app/core/shared/ui/empty-state/empty-state.component.ts`; `android/app/src/main/assets/public/styles-BXSCLMH6.css` |
| `2.5rem` | Empty-state vertical padding (`py-10`) | `src/app/core/shared/ui/empty-state/empty-state.component.ts`; `android/app/src/main/assets/public/styles-BXSCLMH6.css` |

## Radius

7 declarations. The 10 px radius used by buttons, inputs and header icon buttons is an explicit component rule, not the 8 px `--r-md` token.

| Token | Value | Usage | Source path |
| --- | --- | --- | --- |
| `--r-xs` | `4px` | Small corners | `src/styles.css` |
| `--r-sm` | `6px` | Focus outline corner | `src/styles.css` |
| `--r-md` | `8px` | Compact corners | `src/styles.css` |
| `--r-lg` | `12px` | Cards and toasts | `src/styles.css` |
| `--r-xl` | `16px` | Empty-state tile | `src/styles.css` |
| `--r-2xl` | `24px` | Extra-large corners | `src/styles.css` |
| `--r-full` | `9999px` | Pills | `src/styles.css` |

## Shadows

2 scoped declarations for 1 custom property. Ordinary cards use a border, not elevation. Toasts use `0 12px 32px var(--color-shadow)` (`src/app/core/shared/ui/toast/toast.component.ts`).

| Token | Value | Scope | Usage | Source path |
| --- | --- | --- | --- | --- |
| `--color-shadow` | `rgba(17,17,19,0.08)` | Light / root | Themed shadow color | `src/styles.css` |
| `--color-shadow` | `rgba(0,0,0,0.45)` | Dark | Themed shadow color | `src/styles.css` |

## Layering

10 declarations, lowest to highest.

| Token | Value | Usage | Source path |
| --- | --- | --- | --- |
| `--z-header` | `10` | Shell header | `src/styles.css` |
| `--z-page-header` | `15` | Sticky page header | `src/styles.css` |
| `--z-bottomnav` | `20` | Bottom navigation | `src/styles.css` |
| `--z-timer-pinned` | `25` | Pinned timer | `src/styles.css` |
| `--z-sheet-backdrop` | `40` | Sheet backdrop | `src/styles.css` |
| `--z-sheet` | `45` | Sheet | `src/styles.css` |
| `--z-modal-backdrop` | `50` | Modal backdrop | `src/styles.css` |
| `--z-modal` | `55` | Modal | `src/styles.css` |
| `--z-toast` | `70` | Toast | `src/styles.css` |
| `--z-celebration` | `80` | Celebration | `src/styles.css` |

## Component rules

| Component | Rule | Source path |
| --- | --- | --- |
| Page header | Sticky page surface at 0.92 alpha, 20 px backdrop blur and a line divider; 32/38 title with optional secondary subtitle. Named icon actions use 44 × 44 px targets and 10 px corners. | `src/app/core/shared/ui/page-header/page-header.component.ts` |
| Card | Surface, 12 px radius, 16 px default padding. The default raised variant adds a 1 px line border, not a shadow. | `src/app/core/shared/ui/card/card.component.ts` |
| Button | Native button for actions, anchor for navigation. Primary: accent/accent-on; secondary: surface/ink with line border; ghost: transparent/ink-2; destructive: surface/danger with 40% danger border; soft: accent tint/accent-ink. Heights 36/44/56 px, type 13/15/17 px, 10 px corners. Small expands to a 44 px hit target; disabled is 45% opaque and blocks pointer input. | `src/app/core/shared/ui/button/button.component.ts`; `src/styles.css` |
| Input | Visible label, optional prefix/suffix, helper replaced by error when present. Surface, 10 px corners, line border; focus uses accent and invalid uses danger. Heights 36/44/56 px, type 13/15/17 px. | `src/app/core/shared/ui/input/input.component.ts` |
| Chip | 24/28 px high pill with 11/12 px type. Inactive uses surface/line/ink-2; active uses accent tint, accent border and accent-ink. Passive labels are not focusable; interactive chips respond to Enter and Space. Convey selection in more than color when used as a filter. | `src/app/core/shared/ui/chip/chip.component.ts` |
| Empty state | Center a 24 px icon in a 56 px square empty-tone tile with 16 px corners. Follow with a short title, optional explanation and one next action when available. | `src/app/core/shared/ui/empty-state/empty-state.component.ts` |
| Skeleton | The default specimen is 12 px high with a 6 px radius; production shimmers between empty and line-soft. The offline board shows a still frame. | `src/app/core/shared/ui/skeleton/skeleton.component.ts` |
| Toast | Surface card, 12 px corners, themed shadow, icon and status text. Info: line and ink-2; success: 40% accent border and accent-ink icon; error: 50% danger border and danger icon. Optional action and named close control. | `src/app/core/shared/ui/toast/toast.component.ts` |
| Bottom navigation | Four equal columns on a surface separated by a top line: Inicio (`/`), Entrenar (`/training`), Historial (`/history`), Perfil (`/profile`). The bar stays fixed while the main content scrolls. Icons are 22 px, labels 11/14, and targets at least 48 px high. Current tab uses accent-ink, heavier text and `aria-current="page"`. | `src/app/shell/navigation/bottom-nav.component.ts`; `src/app/shell/layout/app-layout.component.ts` |

## Inicio and Historial

Inicio opens at `/`. Show the two-column **Áreas** grid first: Entrenar, Comidas, Cuerpo/Salud and Recorridos. Each card is a link with an icon, title and short description. Place **Diario de hoy** below the grid in the same scrolling content, without moving the bottom bar.

Group records by local day, newest first, with relative labels such as **Hoy** and **Ayer**. Show actual start times for sessions and routes when available; meals show their meal slot (e.g. **Desayuno**) and body measurements show only their day. Never substitute an edit timestamp. With no records, show **Todavía no hay registros.** Historial reuses the diary without the area grid. The first-use training guide remains in Entrenar.

Source: `src/app/features/home/ui/home.page.html` and `src/app/features/home/ui/home.page.ts`.

Label provenance for the board: accent names in `src/app/features/profile/ui/pages/profile.page.ts`; Recorridos and Importar GPX in `src/app/features/activities/ui/pages/activity-list.page.ts`; Salud in `src/app/features/health/ui/pages/health.page.ts`; Agregar comida in `src/app/features/nutrition/ui/components/nutrition-section.component.html`.
