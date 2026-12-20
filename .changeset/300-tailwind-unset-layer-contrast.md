---
"@ariakit/tailwind": patch
---

Fixed `ak-layer-contrast-(--amount)` painting a black layer, or a layer without its chroma, instead of using the default amount of `ak-layer-contrast` when `--amount` is unset.
