---
"@ariakit/utils": patch
---

Added the `WidenSingleLiteral` type, which transforms a single literal type into its primitive type, such as `"a"` into `string`, but keeps a union of literals.
