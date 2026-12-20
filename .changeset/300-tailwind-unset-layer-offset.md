---
"@ariakit/tailwind": patch
---

Fixed `ak-layer-offset-(--depth)` and `ak-layer-(number:--depth)` painting the layer with the `canvas` color of the browser, such as white, instead of adding no offset when `--depth` is unset.
