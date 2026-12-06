---
"@ariakit/tailwind": patch
---

Reduced the rendering time of `ak-layer` and `ak-text` elements by 19% at page load and by 11% after class changes on the `@ariakit/tailwind` performance page, without changes to the resulting colors. In browsers that support `if()`, layers without layer or state utilities, such as the frames of most controls, skip more of the work.
