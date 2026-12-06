---
"@ariakit/tailwind": patch
---

Reduced the rendering time at page load on the `@ariakit/tailwind` performance page by 6%, without changes to the resulting styles. `ak-frame` elements without a radius utility, and frames with `ak-frame-force` or `ak-frame-cover`, skip most of the radius computation.
