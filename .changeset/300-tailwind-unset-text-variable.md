---
"@ariakit/tailwind": patch
---

Fixed utilities of `ak-text` with an unset custom property, such as `ak-text-lighten-(--amount)`, giving the text the color of its parent instead of keeping the `ak-text` color. This affected the `lighten`, `darken`, `saturate`, `desaturate`, `h-rotate`, `push`, `min`, `max`, `min-l`, `max-l`, and `min-c` utilities.
