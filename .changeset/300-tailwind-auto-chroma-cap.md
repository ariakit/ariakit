---
"@ariakit/tailwind": patch
---

Fixed `ak-layer-max-c-auto` letting layers near mid lightness, such as `ak-layer-[oklch(0.5_0.39_30)]`, keep a chroma above `--chroma-p3-max`, the cap of layers without chroma bounds.
