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

The current local stack is `Tahoma, Arial, sans-serif`, which provides broad Persian and Arabic glyph coverage without a network font dependency. Keep body copy readable and reserve the largest sizes for short headings.

## GP-044 — Buttons

The shared `Button` component renders a semantic native button and supports normal HTML button props, disabled state, and primary/secondary variants. `.button`, `.button-primary`, `.button-secondary`, `.button-small`, disabled, and `:focus-visible` styles define its visual behavior. Link navigation remains an anchor/Next Link so browser navigation semantics stay intact.
