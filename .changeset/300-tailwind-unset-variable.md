---
"@ariakit/tailwind": patch
---

Default values for unset custom properties in color utilities

A color utility with an unset custom property, such as `ak-layer-lighten-(--amount)`, now uses its default value. For most utilities, this means no change to the color. Before, the unset property made the whole color invalid. For example, this layer was white, and it is now blue:

```html
<div class="ak-layer ak-layer-blue-600 ak-layer-lighten-(--amount)"></div>
```

This update fixes these utilities:

- **Layers keep their color.** `ak-layer-offset-*`, `ak-layer-(number:--amount)`, and the `lighten`, `darken`, `saturate`, `desaturate`, and `h-rotate` utilities of `ak-layer` and `ak-state` no longer paint the layer with the `canvas` color of the browser, such as white.

- **Layer limits add no limit.** `ak-layer-min-*`, `ak-layer-max-*`, `ak-layer-min-l-*`, and `ak-layer-max-l-*` no longer paint a wrong color, such as white. `ak-layer-min-c-*` no longer paints the color of the parent layer.

- **Contrast floors keep the default amount.** `ak-layer-contrast-*` no longer paints a white or black layer, or a layer without its chroma. It uses the default amount of `ak-layer-contrast`.

- **Text keeps its color.** The `push`, `lighten`, `darken`, `saturate`, `desaturate`, `h-rotate`, `min`, `max`, `min-l`, `max-l`, and `min-c` utilities of `ak-text` no longer give the text the color of its parent.

- **Edges and outlines keep their color.** The same utilities of `ak-edge` and `ak-outline`, and `ak-edge-alpha-*`, no longer remove the color of the edge or the outline.

To use another value when the property is unset, write a fallback, such as `ak-layer-lighten-(--amount,0.1)`.
