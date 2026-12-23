---
"@ariakit/tailwind": patch
---

Faster `ak-layer`, `ak-text`, and `ak-frame` styles

The browser now does less work to compute the styles of `ak-layer`, `ak-text`, and `ak-frame` elements. In earlier measurements, computing the styles and layout of the `@ariakit/tailwind` performance page took 50% less time at page load and 54% to 57% less time after layer and text class changes than in 0.2.11. The figures in the list below are for the changes that they describe, so they don't add up to that total.

- **Layers and text.** The rendering time of `ak-layer` and `ak-text` elements is 34% lower at page load and 32% lower after class changes. In browsers that support `if()`, layers without layer or state utilities, such as the frames of most controls, skip more of the work.

- **Nested layers.** In browsers that support `if()`, an `ak-layer` inside another layer, without layer or state utilities or `ak-outset`, reuses the color of its parent layer instead of computing it again. Without edge utilities, it also reuses the edge color of its parent layer. It computes them again when the contrast or `--chroma-p3-max` changes between them, when the parent layer is dark and the layer around it is light or missing, when the parent layer is light and the layer around it is dark, or when the parent layer has an edge utility or a minimum or maximum chroma other than `ak-layer-max-c-auto`. In an app shell with a sidebar, the rendering time to open the sidebar is 12% lower.

- **Layer and state modifiers.** Layers with `ak-layer-<number>`, `ak-layer-offset-*`, `ak-layer-push-*`, `ak-layer-contrast`, `ak-state-<number>`, `ak-state-offset-*`, or `ak-state-push-*` repeat less of their color math. The rendering time after layer and text class changes is 26% lower.

- **Layer edges.** Layers compute a shorter edge color unless an edge utility on the layer changes the edge color, lightness, chroma, or hue. In browsers that support `if()`, layers without a contrast preference also repeat less of their color math. The rendering time is 8% lower at page load and 9% lower after layer and text class changes.

- **Class changes in layers.** `ak-layer` no longer makes Chromium check the `class` attribute of its children. With a `:has()` rule that styles elements through a universal selector, such as `.list:has(.empty) > *`, that check restyled the whole layer on each class change inside it. For example, a key press that moves a class to the next row of a 200-row list now restyles 2 elements instead of 201.

- **Work for other utilities.** `ak-layer`, `ak-frame`, and `ak-outline` elements no longer compute values that only other utilities read. In browsers that support `if()`, `ak-layer-contrast` and `ak-ink-*` also skip the parts of their color math that the element doesn't need. With this change and the reuse of edge colors in nested layers, the rendering time of a restyle on the navigation recipe page is 11% lower, and in an app shell with tabs, the rendering time to select the next tab is 12% lower. In exchange, Tailwind compiles more CSS for each variant of most layer, state, edge, and ink modifiers, such as `ak-layer-lighten-10` and `ak-ink-60`. With all the changes in this list, the brotli-compressed CSS of the Ariakit site is about 2% larger than with 0.2.11.

- **Frame radius.** `ak-frame` elements without a radius utility, and frames with `ak-frame-force` or `ak-frame-cover`, skip most of the radius computation, without changes to the resulting styles. The rendering time at page load is 6% lower.

- **Layer lightness.** In three Chromium benchmark runs, toggling layer and text classes on the `@ariakit/tailwind` performance page took about 2% to 6% less time. None of the runs met the benchmark's threshold for a significant change.

- **Contrast-safe lightness.** Layers and their layer and state modifiers use shorter color math to keep the layer lightness out of the range where text can't reach its contrast. The rendering time is 15% to 16% lower at page load and 17% to 24% lower after layer and text class changes. The CSS that Tailwind compiles for the Ariakit site is also about 5% smaller, or about 2% smaller with brotli.
