---
"@ariakit/tailwind": patch
---

Reduced the style recalculation cost of nested `ak-frame` elements without a radius utility. These frames, and frames with `ak-frame-force` or `ak-frame-cover`, skip most of the radius computation, and the resulting styles don't change.
