---
"@ariakit/tailwind": patch
---

Fixed `ak-text-lighten-(--amount)`, and the `darken`, `saturate`, `desaturate`, and `h-rotate` utilities of `ak-text`, giving the text the color of its parent instead of keeping the `ak-text` color when `--amount` is unset.
