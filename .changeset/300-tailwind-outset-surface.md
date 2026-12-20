---
"@ariakit/tailwind": patch
---

Fixed `ak-outset` measuring from the wrong color when no layer surrounds the parent layer, when the parent layer also has `ak-outset`, when the parent is not a layer, when a pseudo-element of a layer has both `ak-layer` and `ak-outset`, and when `ak-outset` comes only from `@apply` in a class with another name.
