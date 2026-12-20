---
"@ariakit/tailwind": patch
---

Fixed utilities of `ak-edge` and `ak-outline` with an unset custom property, such as `ak-edge-push-(--amount)`, losing the color of the edge or the outline instead of keeping it. This affected the `push`, `lighten`, `darken`, `saturate`, `desaturate`, `h-rotate`, `min`, `max`, `min-l`, `max-l`, and `min-c` utilities, and `ak-edge-alpha`.
