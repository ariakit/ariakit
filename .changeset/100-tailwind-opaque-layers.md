---
"@ariakit/tailwind": minor
---

Opaque layer colors

**BREAKING** if you pass a layer color with an alpha below 1, such as `ak-layer-[#0005]`.

The `ak-layer` utility now ignores the alpha of its color, so every layer color is opaque. To paint a translucent surface, mix the layer color with `transparent` in a background utility on the same element.

Before:

```html
<header class="ak-layer ak-layer-[#fffc] backdrop-blur-md"></header>
```

After:

```html
<header
  class="ak-layer ak-layer-white bg-[color-mix(in_oklab,var(--ak-layer)_80%,transparent)] backdrop-blur-md"
></header>
```
