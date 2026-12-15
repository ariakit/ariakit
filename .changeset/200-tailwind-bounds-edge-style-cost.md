---
"@ariakit/tailwind": patch
---

Reduced the rendering time of the `@ariakit/tailwind` performance page by 8% at page load and by 9% after layer and text class changes. Layers compute a shorter edge color unless an edge utility on the layer or an ancestor changes the edge color, lightness, chroma, or hue, and in browsers that support `if()`, layers without a contrast preference repeat less of their color math.
