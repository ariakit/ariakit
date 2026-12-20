---
"@ariakit/tailwind": patch
---

Fixed limits of `ak-layer` with an unset custom property painting a wrong color instead of adding no limit. `ak-layer-min-c-(--limit)` painted the color of the parent layer. The lightness limits, such as `ak-layer-min-(--limit)`, painted a wrong color, such as white, on a layer with an offset, a push, or another limit.
