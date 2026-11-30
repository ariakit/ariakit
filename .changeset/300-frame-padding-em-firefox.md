---
"@ariakit/tailwind": patch
---

Fixed `ak-frame-p-*` and padding modifiers such as `ak-frame-xl/2` in Firefox when the padding gets its `em` only through two or more custom properties. Firefox could resolve that `em` against the text size of the parent instead of the text size of the frame.
