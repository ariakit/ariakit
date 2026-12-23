---
"@ariakit/tailwind": patch
---

Fixed nested `ak-layer-<number>` and `ak-state-<number>` offsets that cancel each other out to restore the color of the outer layer, such as two nested `ak-layer-30` layers inside an `ak-layer-blue-600` layer. In Chromium, offsets and pushes that end exactly at the contrast limit now stop there, as in Firefox. For example, `ak-layer-45` on a white layer is now a dark layer with white text.
