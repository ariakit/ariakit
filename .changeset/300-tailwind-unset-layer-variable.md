---
"@ariakit/tailwind": patch
---

Fixed utilities with an unset custom property painting the layer with the `canvas` color of the browser, such as white, instead of keeping its color. This affected `ak-layer-offset-(--amount)`, `ak-layer-(number:--amount)`, and the `lighten`, `darken`, `saturate`, `desaturate`, and `h-rotate` utilities of `ak-layer` and `ak-state`, such as `ak-layer-lighten-(--amount)`.
