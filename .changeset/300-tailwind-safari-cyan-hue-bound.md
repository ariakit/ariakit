---
"@ariakit/tailwind": patch
---

Fixed `ak-layer` elements with a hue of exactly 150 and a chroma above 0.29, such as with `ak-layer-h-150` and `ak-layer-c-30`, counting as light layers in Safari, with black text and the `ak-light` variants, where other browsers counted them as dark.
