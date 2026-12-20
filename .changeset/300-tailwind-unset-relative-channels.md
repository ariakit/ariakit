---
"@ariakit/tailwind": patch
---

Fixed `ak-layer-lighten-(--amount)` and `ak-state-lighten-(--amount)`, and the `darken`, `saturate`, `desaturate`, and `h-rotate` utilities, painting the layer with the `canvas` color of the browser, such as white, instead of keeping its color when `--amount` is unset.
