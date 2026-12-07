---
"@ariakit/tailwind": patch
---

Fixed `ak-frame` lengths in Firefox when an `em` or `lh` reaches them only through two or more custom properties. Firefox could resolve that unit against the text of the parent instead of the text of the frame. This affects `ak-frame-p-*`, `ak-frame-m-*`, `ak-frame-rounded-*`, `ak-frame-border-*`, `ak-frame-ring-*`, `ak-frame-bordering-*`, `ak-frame-divide-*`, and the radius and padding of `ak-frame-*`.
