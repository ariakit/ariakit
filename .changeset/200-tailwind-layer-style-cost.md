---
"@ariakit/tailwind": patch
---

Reduced the rendering time after layer and text class changes on the `@ariakit/tailwind` performance page by 12%. Layers with `ak-layer-<number>`, `ak-layer-offset-*`, `ak-layer-push-*`, or `ak-layer-contrast` now repeat less of their color math.
