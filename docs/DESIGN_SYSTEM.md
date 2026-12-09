# Ham-Hediye Design System

## GP-041 — Brand identity

The product name is **هم‌هدیه** (Ham-Hediye). The identity centers on shared celebration, generosity, warmth, and a distinctly Persian reading experience. The mark uses the Persian letter «ه» in a small gift-like tile; decorative illustration stays secondary to readable content.

## GP-042 — Color tokens

| Token | Value | Role |
|---|---|---|
| `--ink` | `#173c32` | Deep green for text, structure, and contrast |
| `--soft` | `#49655d` | Secondary text |
| `--paper` | `#f8f1e5` | Warm page background |
| `--light` | `#fffaf1` | Surface and inverse text |
| `--coral` | `#c63e32` | Primary action and emphasis |
| `--gold` | `#e6b64d` | Accent and focus indicator |
| `--lav` | `#cbc3e7` | Supporting illustration accent |

## GP-043 — Typography

The shared Persian UI stack starts with the local `B Yekan` font and falls back to Tahoma and Arial. English regions use Arial. Card and board content use the font family selected from the central design-asset registry, with locally hosted faces declared in `apps/web/app/style.css`. Keep body copy readable and reserve the largest sizes for short headings.

## GP-044 — Buttons

The shared `Button` component renders a semantic native button and supports normal HTML button props, disabled state, and primary/secondary variants. `.button`, `.button-primary`, `.button-secondary`, `.button-small`, disabled, and `:focus-visible` styles define its visual behavior. Link navigation remains an anchor/Next Link so browser navigation semantics stay intact.

## Shared layouts and interactions

- Use the warm canvas and light bordered panels from `design-system.css`. Apply shared action, status, focus and control-size tokens to interactive elements.
- Reuse the public, signed-in, management, studio or admin shell for navigation. Keep the current destination identifiable and group secondary actions in disclosures when space is limited.
- Use one page heading followed by section headings. Give independent navigation landmarks distinct labels. Prefer native buttons, labeled inputs, selects and disclosures.
- Use inline status feedback near the affected control. Announce async outcomes with a status or alert as appropriate. Show loading, empty and failed states in their own right.
- Confirm high-impact actions such as revocation, archiving or refund decisions. Keep sandbox transactions labeled as simulated in each payment step and result.
- Use CSS logical spacing and alignment. Give mixed-direction user content `dir="auto"` and isolate inline values where surrounding text can change punctuation or number order. Keep the local preview visible at narrow widths and let dense record tables scroll within their container.
- Keep keyboard focus visible, restore it when dismissing navigation or dialogs, and honor reduced-motion preferences.

See [the frontend verification checklist](FRONTEND_REDESIGN_VERIFICATION.md) for route coverage and screenshots.
