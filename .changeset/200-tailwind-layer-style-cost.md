---
"@ariakit/tailwind": patch
---

Reduced the rendering time after layer and text class changes on the `@ariakit/tailwind` performance page by 26%. Layers with `ak-layer-<number>`, `ak-layer-offset-*`, `ak-layer-push-*`, `ak-layer-contrast`, `ak-state-<number>`, `ak-state-offset-*`, or `ak-state-push-*` now repeat less of their color math.
