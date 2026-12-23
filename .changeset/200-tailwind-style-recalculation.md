---
"@ariakit/tailwind": patch
---

Faster `ak-layer`, `ak-text`, and `ak-frame` styles

The browser now does less work to compute the styles of `ak-layer`, `ak-text`, and `ak-frame` elements. In Chrome benchmarks that compare this version with 0.2.11, computing the styles and layout of the `@ariakit/tailwind` performance page, which uses many utilities together, takes about 55% less time, both at page load and after layer and text class changes. On the navigation recipe page of the Ariakit site, this work takes about 40% less time, both at page load and when the browser computes the style of every element again. When the sidebar of an app shell opens or closes, it takes about 15% to 30% less.

- **Layers and text.** `ak-layer` and `ak-text` elements need less color math. In browsers that support `if()`, layers without layer or state utilities, such as the frames of most controls, skip more of the work.

- **Nested layers.** In browsers that support `if()`, an `ak-layer` inside another layer, without layer or state utilities or `ak-outset`, reuses the color of its parent layer instead of computing it again. Without edge utilities, it also reuses the edge color of its parent layer. It computes them again when the contrast or `--chroma-p3-max` changes between them, when the parent layer is dark and the layer around it is light or missing, when the parent layer is light and the layer around it is dark, or when the parent layer has an edge utility or a minimum or maximum chroma other than `ak-layer-max-c-auto`.

- **Layer and state modifiers.** Layers with `ak-layer-<number>`, `ak-layer-offset-*`, `ak-layer-push-*`, `ak-layer-contrast`, `ak-state-<number>`, `ak-state-offset-*`, or `ak-state-push-*` repeat less of their color math. Layers, with or without these modifiers, also use shorter color math to keep the layer lightness out of the range where text can't reach its contrast.

- **Layer edges.** Layers compute a shorter edge color unless an edge utility on the layer changes the edge color, lightness, chroma, or hue. In browsers that support `if()`, layers without a contrast preference also repeat less of their color math.

- **Class changes in layers.** `ak-layer` no longer makes Chromium check the `class` attribute of its children. With a `:has()` rule that styles elements through a universal selector, such as `.list:has(.empty) > *`, that check restyled the whole layer on each class change inside it. For example, a key press that moves a class to the next row of a 200-row list now restyles 2 elements instead of 201.

- **Work for other utilities.** `ak-layer`, `ak-frame`, and `ak-outline` elements no longer compute values that only other utilities read. In browsers that support `if()`, `ak-layer-contrast` and `ak-ink-*` also skip the parts of their color math that the element doesn't need.

- **Frame radius.** `ak-frame` elements without a radius utility, and frames with `ak-frame-force` or `ak-frame-cover`, skip most of the radius computation, without changes to the resulting styles.

In exchange, Tailwind compiles more CSS for each variant of most layer, state, edge, and ink modifiers, such as `ak-layer-lighten-10` and `ak-ink-60`. The brotli-compressed CSS of the Ariakit site is about 2% larger than with 0.2.11.
