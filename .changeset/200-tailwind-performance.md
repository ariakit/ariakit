---
"@ariakit/tailwind": patch
---

Faster `ak-layer`, `ak-text`, and `ak-frame` styles

In our benchmarks, compared with 0.2.11:

- Loading a page that uses many utilities, or changing its layer and text classes, takes **55% less time** to compute styles and layout.
- Loading a page of the Ariakit site with over 300 layers takes **40% less time** to compute styles and layout.
- With Tailwind 4.2 or later, each variant of `ak-text` compiles to at least **40% less CSS**, and of `ak-edge-contrast` to **65% less**.

The compressed CSS of a site can still be about 2% larger, because most layer, state, edge, and ink modifiers compile to more CSS.
