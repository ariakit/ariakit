---
"@ariakit/tailwind": patch
---

Default values for unset custom properties in color utilities

A utility that adjusts a color with an unset custom property, such as `ak-layer-lighten-(--amount)`, now uses its default value. Before, the unset property made the whole color invalid. For example, this layer was white, and it is now blue:

```html
<div class="ak-layer ak-layer-blue-600 ak-layer-lighten-(--amount)"></div>
```

This applies to the utilities of `ak-layer`, `ak-state`, `ak-text`, `ak-edge`, and `ak-outline` that adjust a color, such as `lighten`, `saturate`, and `min`. To use another value when the property is unset, write a fallback, such as `ak-layer-lighten-(--amount,0.1)`.
