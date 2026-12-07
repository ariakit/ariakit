---
"@ariakit/tailwind": patch
---

Reduced the rendering time of `ak-layer` and `ak-text` elements by 34% at page load and by 32% after class changes on the `@ariakit/tailwind` performance page, without changes to the resulting colors. In browsers that support `if()`, layers without layer or state utilities, such as the frames of most controls, skip more of the work.
