---
"@ariakit/tailwind": patch
---

Fixed `ak-text` having the wrong color, often white on a white layer, when the build rewrites `lch()` and `oklch()` colors for older browsers, as a new Next.js project does by default.
