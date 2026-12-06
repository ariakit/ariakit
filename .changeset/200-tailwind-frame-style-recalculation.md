---
"@ariakit/tailwind": patch
---

Reduced the rendering time of `ak-frame` elements by 3% at page load on the `@ariakit/tailwind` performance page, without changes to the resulting styles. Frames without a radius utility, and frames with `ak-frame-force` or `ak-frame-cover`, skip most of the radius computation.
