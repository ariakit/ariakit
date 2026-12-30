# Ariakit Tailwind

**Important:** This package is experimental and does not follow semantic versioning, meaning breaking changes may occur in patch and minor versions.

Ariakit Tailwind is a Tailwind CSS v4 plugin that brings Ariakit Styles to your projects. It enables developers to build accessible design systems with **relative colors and radii** instead of fixed values, giving end users full freedom to customize the theme without sacrificing visual consistency. Swap a brand color, radius, or spacing scale, and every derived surface, text, and border rebalances itself automatically.

Ariakit Tailwind is framework and library agnostic. It works with any frontend framework (React, Vue, Svelte, Astro, …) and any component library (Ariakit React, Radix UI, React Aria, …).

## Contents

- [Quick start](#quick-start)
- [Theming](#theming)
- [Mental model](#mental-model)
- [`ak-layer`](#ak-layer): background, text, and border colors for a surface
- [`ak-state-*`](#ak-state): interactive state adjustments
- [`ak-disabled`](#ak-disabled): disabled contrast for custom control surfaces
- [`ak-ink`](#ak-ink): text opacity inside a layer
- [`ak-text`](#ak-text): colored text with automatic contrast
- [`ak-edge-*`](#ak-edge): border and ring colors of a layer
- [`ak-outline`](#ak-outline): outline colors
- [`ak-outset`](#ak-outset): color context from the layer around the parent layer
- [`ak-frame`](#ak-frame): radius, padding, margin, borders, and layout
- [Variants](#variants)
- [Migrating to v0.2](#migrating-to-v02)

## Quick start

1. [Install Tailwind v4](https://tailwindcss.com/docs/installation/using-vite).

2. Install Ariakit Tailwind:

   ```sh
   npm i @ariakit/tailwind
   ```

3. Import it alongside Tailwind in your CSS file:

   ```css
   @import "tailwindcss";
   @import "@ariakit/tailwind";
   ```

4. Apply the base layer to a container element (must **not** be `html` or `:root`):

   <!-- prettier-ignore -->
   ```html
   <body class="ak-layer ak-layer-white dark:ak-layer-gray-950">
   ```

   Or via `@apply`:

   ```css
   body {
     @apply ak-layer ak-layer-white dark:ak-layer-gray-950;
   }
   ```

   These root colors establish one application canvas. The [theming](#theming) section replaces them with a semantic canvas token, and the [mental model](#mental-model) explains how to choose descendant surfaces.

### Base styles and other utilities

The base styles of `ak-layer`, `ak-frame`, `ak-frame-cover`, and `ak-frame-backdrop`, and the gap that `ak-frame-gap-*` sets, are in a nested `ak` cascade layer inside the Tailwind `utilities` layer. Another utility on the same element overrides them, whatever order Tailwind gives the two rules. Modifier utilities, such as `ak-layer-10` and `ak-frame-p-2`, are not in that layer.

```html
<!-- The margin of sr-only applies. -->
<h2 class="ak-frame sr-only">Settings</h2>
```

A base utility with a variant, such as `sm:ak-frame` or `hover:ak-layer`, is in the same layer, so another utility on the element overrides it too. To let it win under its condition, limit the other utility to the opposite condition:

```html
<div class="max-sm:p-2 sm:ak-frame sm:ak-frame-p-6"></div>
```

In CSS outside a cascade layer, `@apply` puts the base styles in a top-level `ak` layer, and rules outside a layer override them. Keep resets and other element rules in a layer, such as the `base` layer of Tailwind:

```css
@layer base {
  button {
    padding: 0;
  }
}

.segment {
  @apply ak-layer ak-frame;
}
```

In a rule inside a cascade layer, `@apply` puts the base styles in an `ak` layer nested in that layer, and every rule directly in that layer overrides them. In the `base` layer, this includes Preflight, which resets properties such as the `margin` and `padding` of every element and the text color of links and buttons. Apply the base utilities in a later layer, such as `components`, and keep element rules out of that layer:

```css
@layer components {
  .card {
    @apply ak-layer ak-frame;
  }
}
```

A stylesheet that the browser can read before the main Tailwind stylesheet, such as a CSS module or a component style block that uses `@reference`, would declare that `ak` layer first, below the layers of Tailwind. Declare the layer order of Tailwind in such a stylesheet:

```css
@reference "../app.css";
@layer theme, base, components, utilities;

.card {
  @apply ak-layer ak-frame;
}
```

Cascade layers reverse the order of important declarations, so when both sides are important, the cases above turn around. With the `important` option of Tailwind, the base styles override every other utility that sets the same property on the element, the modifier utilities of this package included. For example, `ak-layer-transparent` and `ak-ink-*` no longer change the colors of an element with `ak-layer`, and `ak-frame-cover` no longer stretches an element with `ak-frame`. A base utility with the `!` modifier, such as `ak-frame!`, overrides every other important utility that sets the same property, such as `p-4!`. With `!` in `@apply`, such as `@apply ak-frame!`, the base styles override the important rules outside a layer, or directly in the same layer, that set the same property. Everything else in this readme describes normal declarations, without the `important` option or the `!` modifier.

## Theming

Ariakit Tailwind integrates directly with Tailwind's theming system. Every `--color-*`, `--radius-*`, and `--spacing-*` token in your `@theme` block becomes available to the matching Ariakit utilities.

```css
@theme {
  --spacing-px: 1px;

  --color-canvas: #f5f8f7;
  --color-primary: #2563eb;
  --color-warning: #d97706;

  --radius-card: var(--radius-2xl);
  --spacing-card: --spacing(4);

  --radius-field: var(--radius-xl);
  --spacing-field: --spacing(2);

  --radius-dialog: var(--radius-3xl);
  --spacing-dialog: --spacing(6);

  --radius-badge: calc(infinity * 1px);
  --spacing-badge: --spacing(1.5);
}

:root {
  color-scheme: light;

  @variant dark {
    --color-canvas: #0b1110;
    color-scheme: dark;
  }
}
```

Matching radius and spacing names produce semantic frame shortcuts. For example, `ak-frame-card/card` uses `--radius-card` and `--spacing-card`. The `--spacing-px` token enables compact frame padding such as `ak-frame-field/px`.

This setup follows Tailwind's `dark` variant. For a manual theme toggle, configure that variant to match your root selector or override `--color-canvas` and `color-scheme` on the selector directly.

Use the custom canvas instead of repeating absolute colors:

<!-- prettier-ignore -->
```diff
- <body class="ak-layer ak-layer-white dark:ak-layer-gray-950">
+ <body class="ak-layer ak-layer-canvas">
```

### Advanced theme tokens

Ariakit Tailwind exposes additional tokens beyond `--color-*`, `--radius-*`, and `--spacing-*`:

| Token family | Purpose                                                                                                                                                                                                    | Defaults                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--contrast` | Global contrast preference (`0`–`100`). Utilities like `ak-text` push lightness farther from the layer as `--contrast` grows. Automatically set to `100` by the [`contrast-more`](#accessibility) variant. | `0`                                                                                                                                                                                                                                                                                                                                                 |
| `--chroma-*` | Named chroma presets for `ak-layer-*`, `ak-text-*`, `ak-edge-*`, `ak-outline-*`, and all `-c-*` / `-max-c-*` / `-min-c-*` utilities.                                                                       | `grayscale` (0), `muted` (0.05), `balanced` (0.15), `vivid` (0.22), `neon` (0.32)                                                                                                                                                                                                                                                                   |
| `--hue-*`    | Named hue presets (OKLCH degrees) for `-<hue>` / `-h-*` utilities.                                                                                                                                         | Absolute: `red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `magenta`. Relational (relative to current hue): `complementary`, `split1`/`split2`, `analogous1`/`analogous2`, `triadic1`/`triadic2`, `tetradic1`/`tetradic2`/`tetradic3`, `square1`/`square2`/`square3`. `--hue-warm` and `--hue-cool` are used by `-warm-*` / `-cool-*` utilities. |
| `--mix-*`    | Named `color-mix()` interpolation methods used by `ak-layer-mix-*`.                                                                                                                                        | Every CSS color-mix method, e.g. `oklab`, `oklch`, `lab`, `lch`, `hsl`, `hwb`, `srgb`, `srgb-linear`, `display-p3`, `rec2020`, etc. Hyphen-separated forms like `oklch-shorter-hue` are available via `ak-layer-mix-oklch-shorter-hue`.                                                                                                             |

Override any of these in your own `@theme` block:

```css
@theme {
  --contrast: 50;
  --chroma-balanced: 0.18;
  --hue-brand: 250;
  --hue-warm: var(--hue-orange);
}
```

## Mental model

Think in materials, not elements. Ariakit Tailwind models a small tree of intentional surfaces and the content, boundaries, and shapes that belong to them. This material tree is usually much smaller than the DOM tree.

This does not imply skeuomorphic decoration. A flat interface still needs a coherent answer to what lies on the same plane, what sits above it, what is recessed into it, and what has a different material or semantic finish. Tone, containment, edges, and shape communicate those relationships even when there are no realistic textures or shadows.

### Think about the whole scene

Start with one canvas for the application. Then add a layer only when an element represents a visible surface with a purpose. Layout containers, headers, rows, text wrappers, and spacing elements should usually inherit the nearest surface.

Every `ak-layer` paints a background and establishes the text, edge, and contrast context inherited by its descendants. Adding one at every level turns DOM nesting into a tonal staircase:

```html
<!-- Avoid: none of these nested layers has a distinct material purpose. -->
<article class="ak-layer ak-layer-3">
  <header class="ak-layer ak-layer-3">
    <h2 class="ak-layer ak-layer-3">Deployment</h2>
  </header>
</article>
```

A more intentional scene uses one raised card, keeps its ordinary content on the card, and creates a new layer only for the recessed well:

```html
<body class="ak-layer ak-layer-canvas">
  <main class="p-6">
    <article
      class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card ak-frame-bordering grid gap-4"
    >
      <header class="grid gap-1">
        <h2>Deployment</h2>
        <p class="ak-ink-70">Updated two minutes ago</p>
      </header>

      <section
        class="ak-layer ak-layer-darken-3 ak-frame ak-frame-field/field ak-frame-bordering"
      >
        Recessed deployment details
      </section>
    </article>
  </main>
</body>
```

The `body`, card, and well are materials. The `main`, `header`, heading, and paragraph are structure or content on those materials, so they do not need layers.

### Give every surface a spatial role

In ordinary lighting, an exposed surface catches more light while a cutout or well receives less. Ariakit expresses that directional relationship directly, and the same intent holds on light and dark canvases:

| Intent                      | Visual role                                                                                                   | Utilities                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Same plane                  | Content or layout that belongs to the current material                                                        | No new `ak-layer`                                                                         |
| Raised or exposed           | Card, popover, floating toolbar, or control above its support                                                 | `ak-layer ak-layer-lighten-*`                                                             |
| Recessed                    | Well, track, code area, media bed, or pressed region                                                          | `ak-layer ak-layer-darken-*`                                                              |
| Appearance-aware separation | Selected row, adjacent pane, or neutral standalone button that should remain visibly separate in either theme | `ak-layer ak-layer-*`                                                                     |
| New material or pigment     | Canvas, primary action, warning, brand region, or another intentional color boundary                          | `ak-layer ak-layer-<color>`, optionally with `ak-layer-mix-*`                             |
| Interactive response        | The same material responding to hover, press, focus, selection, or disabled state                             | Variant-prefixed `ak-state-*`, `ak-ink-*`, `ak-outline-*`, and other contextual modifiers |
| Parent-directed contrast    | A neutral or pigmented surface whose lightness must move against its supporting layer                         | `ak-layer ak-layer-contrast`, optionally with `ak-layer-<color>`                          |
| Self-relative tonal push    | A surface that needs a minimum tonal move and must skip the ambiguous midrange                                | `ak-layer-push-*`                                                                         |

Numeric `ak-layer-<number>` modifiers are not elevation values. They request appearance-aware separation from the selected source, which defaults to the parent layer. They normally move light sources darker and dark sources lighter, but the contrast-safe lightness pipeline may clamp the target or move it past an ambiguous midrange. Use them to separate a surface without declaring that it is above or below, and use `ak-layer-lighten-*` or `ak-layer-darken-*` when spatial direction matters.

Form fields can be raised material too. For example, `ak-layer ak-layer-lighten-6` keeps a white writing surface on light layers and lifts it on dark layers, where a darker well would look like a hole. The fill alone rarely reaches 3:1 contrast, so pair it with an edge that marks the field boundary, keep that edge at 3:1 with [`ak-edge-contrast`](#contrast-floor), and use an appearance-aware hover state.

A neutral standalone button can use appearance-aware separation when its affordance should remain visible at rest. Use it selectively: buttons inside a toolbar or another shared surface can stay on that plane and rely on state or ink changes for interaction.

Relative adjustments accumulate. Repeating them through wrappers creates competing boxes and can exhaust the useful tonal range. A practical test for every layer is: "Why is this a different material?" If the answer is only "because this element is nested," remove it.

Interactive states usually change the existing material instead of creating another nested surface. For routine hover feedback, prefer an appearance-aware tonal response so it remains perceptible when the component moves between light and dark scenes. Use a fixed lighten or darken direction only when that direction carries meaning, such as a pressed surface moving inward:

```html
<button
  class="ak-layer ak-layer-6 hover:ak-state-6 active:ak-state-darken-6 ak-frame ak-frame-field/field focus-visible:ak-outline focus-visible:ak-outline-primary focus-visible:outline-2"
>
  Save
</button>
```

The button has its own neutral material because it needs to stand out from nearby content. Hover moves its tone in the useful direction for the current theme, while pressing intentionally darkens it. Its focus outline is an external signal, not another material.

### Treat color as a material finish

Lightness usually communicates spatial relationship. Hue, chroma, warmth, and mixing describe the material's pigment, atmosphere, or semantic identity. Changing hue at every nesting level does not create meaningful depth, but keeping every material neutral can hide meaning that should be recognizable at a glance.

Treat hue as information. Keep most of the scene in one family, then spend stronger colors where identity, status, or priority should survive scanning before someone reads the label. A primary action can carry a concentrated brand color, while a status badge can use a lighter tint of its semantic color so it still belongs to the surrounding scene:

```html
<div class="flex items-center gap-2">
  <button
    class="ak-layer ak-layer-primary ak-layer-contrast hover:ak-state-6 active:ak-state-darken-6 ak-frame ak-frame-field/field focus-visible:ak-outline focus-visible:ak-outline-primary focus-visible:outline-2"
  >
    Deploy now
  </button>

  <span
    class="ak-layer ak-layer-warning ak-layer-mix-15 ak-frame ak-frame-badge/badge"
  >
    <span class="ak-text ak-text-warning ak-text-25">Needs review</span>
  </span>
</div>
```

A finish can be fixed or contextual. The primary action keeps one recognizable pigment but lets its tone move away from its support when needed. The default parent-directed contrast amount also keeps it at 3:1 or more against its support, as the [layer contrast floor](#layer-contrast-floor) describes. The badge softens its warning pigment into the surrounding material.

When belonging to the local material matters more than preserving one global swatch, derive the finish from the parent:

```html
<div class="ak-layer ak-layer-primary ak-frame ak-frame-card/card">
  <span
    class="ak-layer ak-layer-6 ak-layer-h-analogous1 ak-layer-c-muted ak-frame ak-frame-badge/badge"
  >
    Related material
  </span>
</div>
```

The child selects an analogous hue, a quieter chroma, and appearance-aware tonal separation from its parent. Complementary, analogous, and triadic hue tokens express other color relationships. Hue changes the pigment family, chroma changes its intensity, and lightness changes its tonal plane. A hue difference can be meaningful without implying depth, but it does not replace tonal separation or an edge when the boundary itself must remain perceivable.

These materials do not need borders when pigment, tone, and shape already separate them from the canvas. Mixing creates a contextual solid color, not transparency and not another depth level.

Custom gradients, patterns, and textures are also surface paint. Derive them from the resolved layer variables so the visible pixels stay related to the contrast context. Define repeated paint as a reusable Tailwind utility:

```html
<div
  class="surface-pattern ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card"
>
  ...
</div>
```

```css
@utility surface-pattern {
  --surface-pattern-color: color-mix(
    in oklab,
    var(--ak-layer),
    var(--ak-layer-parent, canvas) 35%
  );
  background-image: linear-gradient(
    135deg,
    var(--surface-pattern-color) 1px,
    transparent 1px
  );
  background-size: 0.75rem 0.75rem;
}
```

A top-level layer has no resolved parent custom property, so the `canvas` fallback keeps its pattern valid. Nested layers still mix with their actual parent.

A custom image or multistop gradient can still vary independently across the surface, so inspect text contrast against its actual pixels.

### Put content and boundaries on the material

The other utility families describe what belongs to a surface rather than creating more surfaces:

| Feature                       | Material role                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| Normal text                   | Inherits the layer's default ink                                                    |
| [`ak-ink-*`](#ak-ink)         | Changes the strength of neutral writing while preserving a readable contrast floor  |
| [`ak-text-*`](#ak-text)       | Applies adaptive colored pigment to a descendant inside a layer                     |
| [`ak-edge-*`](#ak-edge)       | Configures the seam between the current material and its surroundings               |
| [`ak-outline-*`](#ak-outline) | Draws an external focus or attention signal                                         |
| [`ak-frame-*`](#ak-frame)     | Defines the material's silhouette, inset, border thickness, and concentric geometry |
| [`ak-state-*`](#ak-state)     | Changes the current material temporarily in response to interaction                 |

Static utilities activate their context, while modifiers configure it. Pair `ak-layer-*`, `ak-state-*`, and `ak-edge-*` with `ak-layer` on the same element; pair `ak-text-*` with `ak-text` on the same descendant; pair `ak-frame-*` with `ak-frame`; and pair `ak-outline-*` with `ak-outline`. `ak-ink-*` is self-contained.

Color channel utilities are authored in [OKLCH](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch), so modifiers like `ak-layer-warm-40` or `ak-text-saturate-50` behave predictably across hues. Text contrast is converted to LCH at the final contrast step, and layer mixing can use any supported CSS `color-mix()` interpolation method. Because values are computed relatively, changing one theme token ripples through every material role that depends on it.

Normal text needs no utility. Use `ak-ink-*` for hierarchy and `ak-text` on a descendant when text needs its own adaptive color:

```html
<article class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card">
  <h2>Build complete</h2>
  <p class="ak-ink-70">Finished three minutes ago</p>
  <a class="ak-text ak-text-primary" href="/builds/1284">View build 1284</a>
</article>
```

Do not put `ak-text` on the `ak-layer` element itself. It makes its own background transparent so the ancestor layer can show through.

### Let groups share a material

An edge is a seam between materials, not decoration for every control. Add one when an isolated control needs a clearer affordance or two neighboring materials would otherwise merge. When a toolbar reads as one instrument, let the group own the surface and seam while its buttons share that material:

```html
<div
  role="toolbar"
  aria-label="Formatting"
  class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-field/0.5 ak-frame-bordering inline-flex gap-0.5"
>
  <button
    type="button"
    class="ak-frame ak-frame-field/0.5 border-0 bg-transparent ak-ink-70 hover:ak-ink-100"
  >
    <span class="block px-3 py-1.5">Bold</span>
  </button>
  <button
    type="button"
    class="ak-frame ak-frame-field/0.5 border-0 bg-transparent ak-ink-70 hover:ak-ink-100"
  >
    <span class="block px-3 py-1.5">Italic</span>
  </button>
  <button
    type="button"
    class="ak-frame ak-frame-field/0.5 border-0 bg-transparent ak-ink-70 hover:ak-ink-100"
  >
    <span class="block px-3 py-1.5">Link</span>
  </button>
</div>
```

Repeating a border or ring on every button would fragment the toolbar into unrelated boxes. `ak-frame-bordering` works on the group because its surface has an explicit lighten relationship. With an appearance-aware numeric `ak-layer-*`, choose a fixed `ak-frame-border` or `ak-frame-ring` instead.

Frame padding describes the thickness between a material's silhouette and its contents or a nested surface. A generous inset makes one surface feel contained inside another. A hairline or half-step inset makes adjacent pieces feel cut from the same control, which can make a selected segment sit precisely inside a recessed track:

```html
<div
  role="group"
  aria-label="Period"
  class="ak-layer ak-layer-darken-3 ak-frame ak-frame-field/px inline-flex"
>
  <button
    type="button"
    aria-pressed="false"
    class="ak-frame ak-frame-field/0.5 border-0 bg-transparent"
  >
    <span class="block px-3 py-1.5">Day</span>
  </button>
  <button
    type="button"
    aria-pressed="true"
    class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-field/0.5 border-0"
  >
    <span class="block px-3 py-1.5">Week</span>
  </button>
  <button
    type="button"
    aria-pressed="false"
    class="ak-frame ak-frame-field/0.5 border-0 bg-transparent"
  >
    <span class="block px-3 py-1.5">Month</span>
  </button>
</div>
```

The one-pixel track inset and half-step child insets create a crisp nested silhouette, while the inner spans preserve comfortable hit areas. The track and selected segment are the only distinct materials.

### Give isolated components their own shape

Every isolated card, control, popover, dialog, and badge should declare a non-zero radius by default. An isolated `ak-frame` has a zero declared radius until a radius modifier is applied, while a nested frame may derive an effective concentric radius from its parent. Define semantic radius and padding pairs in the [theme](#theming), then select them in component recipes:

```html
<article class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card">
  ...
</article>
<button class="ak-layer ak-layer-primary ak-frame ak-frame-field/field">
  Primary action
</button>
<div class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-dialog/dialog">
  Dialog
</div>
<span
  class="ak-layer ak-layer-warning ak-layer-mix-15 ak-frame ak-frame-badge/badge"
>
  Badge
</span>
```

These recipes own their shapes even when rendered without a parent frame. When frames are nested, Ariakit reconciles their effective radii with the parent's radius, padding, and border plus the child's frame margin so nearby corners remain concentric.

A square visual language is a theme decision. Override the shared radius tokens once instead of putting `ak-frame-rounded-none` in every component recipe:

```css
:root[data-shape="square"] {
  --radius-card: 0px;
  --radius-field: 0px;
  --radius-dialog: 0px;
  --radius-badge: 0px;
}
```

Local square corners are still appropriate when geometry is intentionally attached or flush, such as a viewport sidebar or an internal segment of a composite control. Use `ak-frame ak-frame-force ak-frame-rounded-none` when that local shape must be exactly square. Let `ak-frame-cover`, `ak-frame-start`, and `ak-frame-end` compute any corners that meet the parent's outer silhouette.

Frame padding and borders participate in concentric geometry. Use `ak-frame-p-*`, the combined `ak-frame-<radius>/<padding>` form, and `ak-frame-border`, `ak-frame-ring`, or `ak-frame-bordering` for the symmetric chrome that shapes a component and stays concentric with its nested frames. Do not replace that chrome wholesale with a full `p-*` override or Tailwind's full `border`, and put large asymmetric layout spacing on an inner wrapper instead.

Axis-specific spacing and seams are a different case, and Tailwind's built-in utilities are the right tool for them. A button commonly needs more horizontal than vertical padding, and a raised header bar commonly uses a bottom border as its seam to the content below. Reach for `px-*` or `py-*` (not the full `p-*`) and side-specific borders such as `border-b`, `border-t`, or `border-x` (not the full `border`) in those cases:

```html
<!-- More horizontal than vertical padding on a control -->
<button class="ak-layer ak-layer-primary ak-frame ak-frame-field/field px-6">
  Wide button
</button>

<!-- A raised header bar whose seam to the content below is a bottom edge -->
<header class="ak-layer ak-layer-lighten-6 border-b px-6 py-4">
  Page header
</header>
```

These axis values are not folded into the concentric radius math, and that is exactly what you want here: the extra horizontal padding and the single-side seam do not describe a rounded corner that a nested frame must stay concentric with, so leaving them out keeps the silhouette correct while still giving you the spacing or separator you asked for. Each example still earns its `ak-layer` as a real material, the raised bar rather than a wrapper added only to color a border, and that layer is what lets the `border-b` pick up the adaptive edge color.

### Read utility values

Bare numeric modifiers use Ariakit's documented authoring scales. For example, lightness and alpha values use `0`–`100`, chroma values use `0`–`40`, and mix amounts use `0`–`100`.

Arbitrary values and custom properties are raw CSS values. Percent-style modifiers use normalized `0`–`1` values in arbitrary or custom-property form, even when their bare numeric forms use Ariakit's `0`–`100` or `0`–`40` authoring scales. Use normalized OKLCH channel values like `ak-layer-l-[0.8]`, normalized percent-style values like `ak-layer-warm-[0.4]` or `ak-text-saturate-[0.25]`, raw deltas like `ak-layer-[calc(l+0.1)]`, percentages where CSS expects them like `ak-layer-mix-amount-[35%]`, and custom properties that already contain those raw values.

When its custom property is unset, a color modifier uses its default value. For most modifiers, this means no change: `ak-state-(--depth)` keeps the color of the layer when neither the element nor an ancestor sets `--depth`. Some modifiers can still change the layer. For example, `ak-layer-fade-(--fade)` fades it by 50%, and `ak-layer-push-(--push)` works like `ak-layer-push-0`, which can still move the lightness. To use another value, write a fallback, such as `ak-state-(--depth,0.1)`. An invalid value, such as `10px`, doesn't count as unset, and the modifier can then give a wrong color.

### Judge the whole scene

Accessibility math protects contrast, not taste. Before shipping, inspect the complete scene and ask:

- Can every layer be described as the canvas, raised, recessed, appearance-aware separation, semantic material, or interactive material?
- Does removing any layer make the hierarchy clearer?
- Do raised and recessed relationships remain coherent when only the canvas changes between light and dark?
- Do hue choices make identity, status, and priority easier to scan without turning every surface into an accent?
- Do hover, active, selected, focus, and disabled states change the existing material with a clear purpose?
- Can a group own one surface and seam instead of bordering every control?
- Would a hairline or half-step frame inset describe a nested relationship better than another roomy box?
- Do isolated component recipes remain intentionally rounded, and can a square theme be achieved by changing shared tokens only?
- Do nested corners and adaptive edges describe the intended material boundaries?
- Does the composition remain coherent in [`contrast-more`](#accessibility), inside another semantic layer, and across supported browsers?

Package contributors should use the existing light, dark, and high-contrast computed-style snapshot matrix. That sandbox deliberately exercises many utilities at once and is a behavior test, not an aesthetic example.

---

## `ak-layer`

Layers are the foundation of Ariakit Styles. Every element with `ak-layer` is a surface with its own background, text, and edge colors, so only use it when the element represents an intentional material. Use `ak-layer-lighten-*` for raised surfaces, `ak-layer-darken-*` for recessed surfaces, and numeric `ak-layer-*` modifiers for appearance-aware separation that does not imply a fixed depth direction.

```html
<body class="ak-layer ak-layer-canvas">
  <article class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-card/card">
    Raised card
  </article>
  <div class="ak-layer ak-layer-darken-3 ak-frame ak-frame-field/field">
    Recessed well
  </div>
  <button class="ak-layer ak-layer-6 ak-frame ak-frame-field/field">
    Appearance-aware control
  </button>
</body>
```

A layer automatically sets border and ring colors through the shared `--ak-edge` color. Use [`ak-frame-border`](#ak-frame) or [`ak-frame-ring`](#ak-frame) to display them:

```html
<div class="ak-layer ak-frame ak-frame-border">Border from ak-layer</div>
<div class="ak-layer ak-frame ak-frame-ring">Ring from ak-layer</div>
```

Use [`ak-edge-*`](#ak-edge) utilities on the same element to fine-tune border and ring colors without touching the layer background.

Some controls open a layer only to give their descendants a color context, not to paint a new surface. `ak-layer` still paints the resolved color, which is invisible against the parent but opaque, so it covers anything drawn behind the control. Add `ak-layer-transparent` when the element must stay see-through until something moves its color:

```html
<div class="ak-layer relative isolate">
  <div class="ak-layer ak-layer-10 absolute -z-1 inset-0"></div>
  <button
    class="ak-layer ak-layer-transparent hover:ak-state-10 ak-frame ak-frame-field/field"
  >
    Lets the surface behind it show through, and paints on hover
  </button>
</div>
```

What makes the element paint is the presence of another utility, not the resolved color. Nearly every other `ak-layer-*` and `ak-state-*` utility counts, including under a variant such as `hover:` or `aria-selected:`, and including the ones that only constrain the result. So `ak-layer-transparent ak-layer-max-l-100` paints even though that bound never changes anything.

The exception to that paint rule is the longhands that need a partner utility. `ak-layer-mix-color-*`, `ak-layer-mix-amount-*` and `ak-layer-mix-method-*` only fill in values that the mixing utilities read, and `ak-layer-contrast-*` only fills in the amount that `ak-layer-contrast` reads. Without that partner on the same element, the color never moves and the element stays see-through.

Only the background is suppressed: the element still resolves `--ak-text` and `--ak-edge`, so `ak-frame-border` on the same element still draws its edge. Those colors come from the layer the element would have painted, not from whatever now shows through it, so keep the two close in lightness, or set the color context on the element that does the painting.

Do not declare a `--color-transparent` theme key. `ak-layer-*` resolves colors through `--value(--color-*, [color])`, so the key would make `ak-layer-transparent` compile as `ak-layer-<color>` too. The layer would resolve from `transparent`. Layer colors are opaque, so the element would paint black with white text, and every descendant that inherits `--ak-layer` and `--ak-text` would use these colors. Tailwind's default theme does not declare it.

Custom backgrounds can read the resolved `--ak-layer` color and `var(--ak-layer-parent, canvas)`. See [Treat color as a material finish](#treat-color-as-a-material-finish) for patterns that stay related to their contrast context.

### Setting the layer color

| Utility                   | Description                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-layer`                | Required base class. Sets background, text, border, and ring colors.                                                                                                                                                                                                                                                                                                |
| `ak-layer-<color>`        | Sets the layer to a specific color. Accepts any theme color (e.g. `ak-layer-primary`, `ak-layer-blue-500`) or arbitrary value (`ak-layer-[#131418]`). Use an opaque color. The layer always paints opaque, but a mix, such as `ak-layer-mix`, reads the alpha of a translucent color and gives a different result than for the opaque color.                        |
| `ak-layer-color-<color>`  | Explicit color-only alias. Useful for custom properties without a typed arbitrary value hint (`ak-layer-color-(--surface)`).                                                                                                                                                                                                                                        |
| `ak-layer-transparent`    | Paints only while another `ak-layer-*` or `ak-state-*` utility applies, including under a variant. Longhands that need a partner utility, such as `ak-layer-mix-color-*` and `ak-layer-contrast-*`, do not count on their own. At rest the element keeps its color context for descendants without painting a background, so whatever sits behind it stays visible. |
| `ak-layer-<number>`       | Applies an appearance-aware lightness offset relative to the selected source, which defaults to the parent layer (`0`–`100`). This provides separation rather than fixed elevation. Bare `ak-layer` doesn't shift lightness on its own. Arbitrary values are raw, e.g. `ak-layer-[calc(l+0.1)]`.                                                                    |
| `ak-layer-offset-<value>` | Explicit lightness-offset alias for `ak-layer-<number>`. Useful for custom properties without a typed arbitrary value hint (`ak-layer-offset-(--depth)`). Arbitrary/custom-property values are raw. An unset property adds no offset.                                                                                                                               |
| `ak-layer-<chroma>`       | Sets chroma from a named preset, e.g. `ak-layer-vivid`, `ak-layer-muted`. See `--chroma-*` tokens.                                                                                                                                                                                                                                                                  |
| `ak-layer-<hue>`          | Sets hue from a named preset, e.g. `ak-layer-red`, `ak-layer-blue`. See `--hue-*` tokens.                                                                                                                                                                                                                                                                           |

### Lightness adjustments

| Utility                      | Description                                                                                                                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-layer-lighten-<number>`  | Lightens the layer by `<number>`%, useful for intentionally raised or exposed surfaces. Arbitrary values are raw (`ak-layer-lighten-[0.05]`).                                                                                                                 |
| `ak-layer-darken-<number>`   | Darkens the layer by `<number>`%, useful for intentionally recessed or pressed surfaces. Arbitrary values are raw (`ak-layer-darken-[0.05]`).                                                                                                                 |
| `ak-layer-push-<number>`     | Minimum lightness shift (self-relative), jumping the forbidden mid-luminance range where contrast math becomes unreliable.                                                                                                                                    |
| `ak-layer-contrast`          | Applies a parent-directed tonal target (preset `30`), preserving hue and chroma, then keeps at least 3:1 against the parent layer. Lightness stays unchanged when it is already farther in that direction. See [Layer contrast floor](#layer-contrast-floor). |
| `ak-layer-contrast-<number>` | Custom contrast amount (`0`–`100`, default `30`). `30` keeps 3:1, and each further `30` multiplies the ratio by 3, so lower amounts don't guarantee 3:1. Sets the amount only. Pair it with `ak-layer-contrast`, which is what reads the amount.              |
| `ak-layer-l-<value>`         | Sets absolute lightness (`0`–`100` for bare numbers, raw `0`–`1` for arbitrary/custom-property values).                                                                                                                                                       |
| `ak-layer-max-<value>`       | Caps lightness (`0`–`100` for bare numbers, raw `0`–`1` for arbitrary/custom-property values) or caps chroma with a named chroma preset (`ak-layer-max-muted`).                                                                                               |
| `ak-layer-min-<value>`       | Floors lightness or chroma, same form as `max-*`.                                                                                                                                                                                                             |
| `ak-layer-max-l-<value>`     | Caps lightness specifically. Useful for custom properties without a typed arbitrary value hint (`ak-layer-max-l-(--max-l)`). Arbitrary/custom-property values are raw.                                                                                        |
| `ak-layer-min-l-<value>`     | Floors lightness specifically. Arbitrary/custom-property values are raw.                                                                                                                                                                                      |

### Layer contrast floor

`ak-layer-contrast` keeps the layer at 3:1 or more against the parent layer, which is the contrast that [WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) asks for a fill that identifies a control or its state, such as a checked checkbox. It first moves the lightness by the contrast amount, then moves only a color that is still short of the ratio, like the [edge contrast floor](#contrast-floor). The floor aims 2.5% over the ratio, and a color that already reaches that keeps its color.

```html
<div class="ak-layer ak-layer-primary">
  <input
    type="checkbox"
    class="ak-layer ak-layer-primary ak-layer-contrast ak-frame ak-frame-field/field"
  />
</div>
```

- The amount sets the ratio. The default, `30`, keeps 3:1, and each further `30` multiplies the ratio by 3, so `41` keeps about 4.5:1 and `53` about 7:1. Lower amounts, such as `ak-layer-contrast-10` at about 1.44:1, separate a surface without the 3:1 guarantee. An unset custom property, as in `ak-layer-contrast-(--amount)`, keeps the default.
- The [`contrast-more`](#accessibility) variant raises the ratio by half, so the default keeps 4.5:1. [`ak-disabled`](#ak-disabled) lowers it with `--ak-disabled-contrast-scale`, to 1.5:1 by default.
- The floor moves the color in the same direction as the lightness shift, away from the parent layer, and it follows [`ak-outset`](#ak-outset). A ratio that this direction can't reach, such as 7:1 against a mid-tone parent layer, ends at black or white.
- A layer stays out of the forbidden mid-lightness range, so a color that the floor moves into that range continues to its far side and can land well over the ratio.
- A color that moves keeps its chroma and hue where the sRGB gamut allows, and it is clipped to sRGB. A color that passes keeps its color, even outside sRGB.
- The floor applies to the resting color. State utilities, such as `hover:ak-state-6`, apply on top of it and can move it under the ratio.
- Like the edge floor, it measures colors clipped to the sRGB gamut, and in Firefox it can land slightly under the ratio on a few parent layers. A layer without a parent layer keeps its color.

### Hue adjustments

| Utility                      | Description                                                                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-layer-warm-<number>`     | Shifts hue toward `--hue-warm` by `<number>`%, along the shortest arc.                                                                                                        |
| `ak-layer-cool-<number>`     | Shifts hue toward `--hue-cool` by `<number>`%, along the shortest arc.                                                                                                        |
| `ak-layer-h-<value>`         | Sets hue from degrees or a named token. Relational presets such as `ak-layer-h-complementary`, `ak-layer-h-analogous1`, and `ak-layer-h-triadic1` derive from the source hue. |
| `ak-layer-h-rotate-<number>` | Rotates the source hue by numeric degrees, for example `ak-layer-h-rotate-30`.                                                                                                |

### Chroma (saturation) adjustments

| Utility                        | Description                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-layer-saturate-<number>`   | Increases chroma by `<number>`%.                                                                                                                        |
| `ak-layer-desaturate-<number>` | Decreases chroma by `<number>`%.                                                                                                                        |
| `ak-layer-c-<value>`           | Sets absolute chroma (`0`–`40` for bare numbers, raw OKLCH chroma for arbitrary/custom-property values) or a named preset.                              |
| `ak-layer-max-c-<value>`       | Caps chroma (`0`–`40` for bare numbers, raw OKLCH chroma for arbitrary/custom-property values) or a named preset.                                       |
| `ak-layer-min-c-<value>`       | Floors chroma, same form.                                                                                                                               |
| `ak-layer-max-c-auto`          | Automatically caps chroma based on layer lightness. Peaks at the mid-luminance threshold and tapers toward extremes so colors stay within the P3 gamut. |

### Mixing with another color

| Utility                        | Description                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ak-layer-mix`                 | Enables mixing. By default, mixes with the parent layer at `50%` using the `oklab` interpolation method.                                                           |
| `ak-layer-mix-<color>`         | Enables mixing with a color, e.g. `ak-layer-mix-primary` or `ak-layer-mix-[#000]`.                                                                                 |
| `ak-layer-mix-color-<color>`   | Sets the mix color for `ak-layer-mix`. Useful for custom properties (`ak-layer-mix-color-(--mix-color)`).                                                          |
| `ak-layer-mix-<number>`        | Enables mixing and sets the mix amount (`0`–`100`).                                                                                                                |
| `ak-layer-mix-amount-<value>`  | Sets the amount for `ak-layer-mix`. Useful for custom properties (`ak-layer-mix-amount-(--mix-amount)`). Arbitrary/custom-property values are raw CSS percentages. |
| `ak-layer-mix-<method>`        | Sets the interpolation method, e.g. `ak-layer-mix-oklch`, `ak-layer-mix-oklch-shorter-hue`, `ak-layer-mix-srgb`. See the `--mix-*` tokens.                         |
| `ak-layer-mix-method-<method>` | Sets the interpolation method for `ak-layer-mix`. Useful for custom properties (`ak-layer-mix-method-(--mix-method)`).                                             |

Combine freely: `ak-layer ak-layer-primary ak-layer-mix-30 ak-layer-mix-oklch` mixes the primary color 30% into the parent layer using OKLCH.

The explicit `ak-layer-mix-color-*`, `ak-layer-mix-amount-*`, and `ak-layer-mix-method-*` longhands configure the mix color, amount, and method, but don't enable mixing by themselves. Pair them with `ak-layer-mix` when setting any of these values independently. Because they leave the color where it was, they also don't count as a color change for `ak-layer-transparent`. The same applies to `ak-layer-contrast-*`, which needs `ak-layer-contrast`.

### Fading toward the parent layer

| Utility                  | Description                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-layer-fade-<number>` | Fades the layer toward the parent layer by `<number>` (`0`–`100`) after the lightness offset, push, and bounds. Arbitrary and custom-property values are raw CSS percentages (`ak-layer-fade-[35%]`, `ak-layer-fade-(--fade)`). |

`ak-layer-mix-*` applies before the lightness offset, push, and bounds, so it can't fade a surface whose push always reaches its bound, such as an inverted surface. `ak-layer-fade-*` fades the color that they produce. For example, `ak-layer ak-layer-push-100 ak-layer-min-l-23 ak-layer-max-l-96 ak-layer-fade-80` keeps 20% of the pushed surface over the parent layer. `ak-layer-contrast` and the `ak-state-*` utilities apply after the fade.

When a layer with a lightness offset or push fades into the forbidden mid-lightness range, it stays on the far side of the range from the parent layer, like `ak-layer-push-*`. Otherwise, a fade on a mid-tone parent layer could end at the lightness of the parent layer and disappear. Other faded colors move to the nearest side of the range.

## `ak-state`

`ak-state-*` utilities are companions to `ak-layer-*` that target interactive states (hover, active, focus). They shift the state layer's lightness, chroma, and hue separately from the idle layer setup. Descendant text and edges still respond to the resulting layer color.

For routine hover feedback, prefer appearance-aware numeric `ak-state-*`. It chooses a useful lightness direction from the current material, so the response remains perceptible across light and dark scenes. Use `ak-state-lighten-*` or `ak-state-darken-*` when the direction itself is intentional.

The static `ak-layer` class must be applied to the same element as `ak-state-*`. Keep `ak-layer` unprefixed, then add state utilities with variants such as `hover:` or `active:`.

```html
<button
  class="ak-layer ak-layer-primary hover:ak-state-6 active:ak-state-darken-6 ak-frame ak-frame-field/field"
>
  Primary action
</button>
```

| Utility                        | Description                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-state-<value>`             | Applies an appearance-aware lightness offset for interactive state (`0`–`100` for bare numbers), parallel to `ak-layer-<number>`. Custom properties can use `ak-state-(--depth)` with raw values. |
| `ak-state-offset-<value>`      | Explicit lightness-offset alias for `ak-state-<value>`. Useful for custom properties (`ak-state-offset-(--depth)`). Arbitrary/custom-property values are raw. An unset property adds no offset.   |
| `ak-state-lighten-<number>`    | Lightens in state context when that fixed direction is intentional.                                                                                                                               |
| `ak-state-darken-<number>`     | Darkens in state context when that fixed direction is intentional.                                                                                                                                |
| `ak-state-saturate-<number>`   | Increases chroma in state context.                                                                                                                                                                |
| `ak-state-desaturate-<number>` | Decreases chroma in state context.                                                                                                                                                                |
| `ak-state-push-<number>`       | Minimum lightness shift in state context.                                                                                                                                                         |
| `ak-state-h-rotate-<number>`   | Rotates hue in state context.                                                                                                                                                                     |

## `ak-disabled`

Applies the same reduced contrast as `:disabled`, `[disabled]`, and `[aria-disabled="true"]`. Use it on a custom control surface, such as a label whose input is disabled. Descendant layers and text inherit the contrast settings.

Enabled descendants also inherit these settings. For example, a control in the first legend of a disabled fieldset remains operable, but inherits reduced contrast, including under `prefers-contrast: more`. There is no public utility to reset that inherited contrast.

```html
<label class="ak-layer ak-disabled ak-ink-0">
  <input type="file" disabled class="sr-only" />
  Upload attachment
</label>
```

The utility changes contrast settings only. Use `ak-ink-0` to dim text to the disabled contrast floor. Keep the disabled attribute on the input to prevent interaction.

## `ak-ink`

Controls the opacity of text inside a layer, which is useful for secondary text, captions, and disabled states. It only sets text color, so it works either on the same element as [`ak-layer`](#ak-layer) (styling the layer's own text) or on a descendant element.

The requested opacity inherits. A nested `ak-layer` keeps the ink of the element around it and recomputes the readable floor against its own background, so an icon slot or a badge inside dimmed text dims with it. Use `ak-ink-100` on the nested element to bring it back to full strength. Text colored with [`ak-text`](#ak-text) keeps its own adaptive color at full opacity, regardless of the ink around it.

```html
<div class="ak-layer ak-layer-canvas ak-ink-70">
  Layer with its own text at least 70% opaque
  <p class="ak-ink-0">Nested text at minimum readable opacity</p>
  <span class="ak-layer ak-layer-primary">Nested layer, still 70% ink</span>
  <span class="ak-layer ak-layer-primary ak-ink-100">Back to full ink</span>
</div>
```

| Utility           | Description                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ak-ink-<number>` | Requests a text alpha (`0`–`100`). The rendered alpha is the larger of the requested value and the minimum that still meets WCAG AA contrast against the current layer, so values below that floor are clamped up; `100` is fully opaque. When the element or an ancestor is disabled or uses [`ak-disabled`](#ak-disabled), the floor is lower. |

## `ak-text`

`ak-text` colors inline text with automatic contrast against the parent layer.

> **Apply `ak-text` to a descendant, not to the layer element itself.** It forces `background-color: transparent` to let the layer show through, which would erase the surface if placed on the `ak-layer` element. For styling the layer's own text color, use [`ak-ink`](#ak-ink) instead.

Normal text should inherit the layer's text color without an extra utility. Use `ak-ink-*` for secondary or translucent text. Use `ak-text` on a descendant when the text needs its own adaptive color or additional contrast, and add `ak-text-<color>` when it needs a specific hue.

```html
<div class="ak-layer ak-layer-canvas">
  <span class="ak-text ak-text-primary">Primary text</span>
  <span class="ak-text ak-text-blue ak-text-vivid">Vivid blue text</span>
</div>
```

### Setting the text color

| Utility                 | Description                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-text`               | Required base class for colored text.                                                                                                                   |
| `ak-text-<color>`       | Applies a color with automatic contrast, e.g. `ak-text-primary`, `ak-text-[#c33]`.                                                                      |
| `ak-text-color-<color>` | Explicit color-only alias. Useful for custom properties (`ak-text-color-(--text-color)`).                                                               |
| `ak-text-<number>`      | Pushes lightness away from the parent layer beyond the automatic readable floor.                                                                        |
| `ak-text-push-<value>`  | Explicit lightness-push alias for `ak-text-<number>`. Useful for custom properties (`ak-text-push-(--push)`). Arbitrary/custom-property values are raw. |
| `ak-text-<chroma>`      | Sets chroma from a named preset (`ak-text-vivid`).                                                                                                      |
| `ak-text-<hue>`         | Sets hue from a named preset (`ak-text-blue`).                                                                                                          |

### Adjustments

| Utility                       | Description                     |
| ----------------------------- | ------------------------------- |
| `ak-text-lighten-<number>`    | Lightens the text color.        |
| `ak-text-darken-<number>`     | Darkens the text color.         |
| `ak-text-saturate-<number>`   | Increases chroma.               |
| `ak-text-desaturate-<number>` | Decreases chroma.               |
| `ak-text-warm-<number>`       | Shifts hue toward `--hue-warm`. |
| `ak-text-cool-<number>`       | Shifts hue toward `--hue-cool`. |

### Channels and bounds

| Utility                     | Description                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-text-l-<value>`         | Sets the candidate absolute lightness (`0`–`100` for bare numbers, raw `0`–`1` for arbitrary/custom-property values). Automatic contrast may adjust the rendered lightness. |
| `ak-text-c-<value>`         | Absolute chroma (`0`–`40` for bare numbers, raw OKLCH chroma for arbitrary/custom-property values) or a named preset.                                                       |
| `ak-text-h-<value>`         | Absolute hue. Accepts named hues or degrees, including custom properties.                                                                                                   |
| `ak-text-h-rotate-<number>` | Rotates hue by degrees.                                                                                                                                                     |
| `ak-text-max-<value>`       | Caps lightness, or caps chroma when given a named chroma preset.                                                                                                            |
| `ak-text-min-<value>`       | Floors lightness or chroma, same form.                                                                                                                                      |
| `ak-text-max-l-<value>`     | Caps lightness specifically. Arbitrary/custom-property values are raw.                                                                                                      |
| `ak-text-min-l-<value>`     | Floors lightness specifically. Arbitrary/custom-property values are raw.                                                                                                    |
| `ak-text-max-c-<value>`     | Caps chroma specifically. Arbitrary/custom-property values are raw.                                                                                                         |
| `ak-text-min-c-<value>`     | Floors chroma specifically. Arbitrary/custom-property values are raw.                                                                                                       |

## `ak-edge`

`ak-edge-*` utilities set the border and ring colors of an element with [`ak-layer`](#ak-layer). Use them to give a border its own hue, chroma, or opacity without changing the surface. There is no bare `ak-edge` class.

The static `ak-layer` class sets the edge color, so it must be applied to the same element as `ak-edge-*`. Without `ak-layer`, `ak-edge-*` has no effect, and a border keeps its default color, which Tailwind sets to the text color. The edge shows only where the element has a border or ring width, such as [`ak-frame-border`](#borders-and-rings) or [`ak-frame-ring`](#borders-and-rings).

```html
<div class="ak-layer ak-frame ak-frame-border ak-edge-10">10% edge opacity</div>
<div class="ak-layer ak-frame ak-frame-border ak-edge-primary ak-edge-40">
  Primary border at 40%
</div>
```

### Setting the edge color

| Utility                 | Description                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-edge-<number>`      | Sets edge alpha (`0`–`100`, default `10`).                                                                                                                    |
| `ak-edge-alpha-<value>` | Explicit alpha alias for `ak-edge-<number>`. Useful for custom properties (`ak-edge-alpha-(--alpha)`). Arbitrary/custom-property values are raw alpha values. |
| `ak-edge-<color>`       | Applies a specific edge color.                                                                                                                                |
| `ak-edge-color-<color>` | Explicit color-only alias. Useful for custom properties (`ak-edge-color-(--edge-color)`).                                                                     |
| `ak-edge-<chroma>`      | Sets chroma from a named preset.                                                                                                                              |
| `ak-edge-<hue>`         | Sets hue from a named preset.                                                                                                                                 |
| `ak-edge-raw`           | Applies the color exactly as specified, a shorthand for `ak-edge-100` + `ak-edge-push-0`.                                                                     |
| `ak-edge-inherit`       | Uses the edge from the nearest ancestor that explicitly sets a frame border, ring, or bordering width; falls back to the current layer edge when none exists. |
| `ak-edge-contrast`      | Keeps the edge at 3:1 or more against the parent layer. See [Contrast floor](#contrast-floor).                                                                |

### Adjustments

| Utility                       | Description                                             |
| ----------------------------- | ------------------------------------------------------- |
| `ak-edge-lighten-<number>`    | Lightens the edge.                                      |
| `ak-edge-darken-<number>`     | Darkens the edge.                                       |
| `ak-edge-saturate-<number>`   | Increases chroma.                                       |
| `ak-edge-desaturate-<number>` | Decreases chroma.                                       |
| `ak-edge-warm-<number>`       | Shifts hue toward `--hue-warm`.                         |
| `ak-edge-cool-<number>`       | Shifts hue toward `--hue-cool`.                         |
| `ak-edge-push-<number>`       | Pushes edge lightness away from the layer for contrast. |

### Channels and bounds

| Utility                     | Description                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `ak-edge-l-<value>`         | Absolute lightness (`0`–`100` for bare numbers, raw `0`–`1` for arbitrary/custom-property values).                    |
| `ak-edge-c-<value>`         | Absolute chroma (`0`–`40` for bare numbers, raw OKLCH chroma for arbitrary/custom-property values) or a named preset. |
| `ak-edge-h-<value>`         | Absolute hue. Accepts named hues or degrees, including custom properties.                                             |
| `ak-edge-h-rotate-<number>` | Rotates hue by degrees.                                                                                               |
| `ak-edge-max-<value>`       | Caps lightness or chroma.                                                                                             |
| `ak-edge-min-<value>`       | Floors lightness or chroma.                                                                                           |
| `ak-edge-max-l-<value>`     | Caps lightness specifically. Arbitrary/custom-property values are raw.                                                |
| `ak-edge-min-l-<value>`     | Floors lightness specifically. Arbitrary/custom-property values are raw.                                              |
| `ak-edge-max-c-<value>`     | Caps chroma specifically. Arbitrary/custom-property values are raw.                                                   |
| `ak-edge-min-c-<value>`     | Floors chroma specifically. Arbitrary/custom-property values are raw.                                                 |

### Contrast floor

`ak-edge-contrast` keeps the edge at 3:1 or more against the parent layer, which is the contrast that [WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) asks for the boundary of a control such as a text field. The floor aims 2.5% over the ratio, and an edge with a color that already reaches that keeps its color.

```html
<input
  class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-field/field ak-frame-border ak-edge-contrast"
/>
<input
  class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-field/field ak-frame-border ak-edge-warning ak-edge-raw ak-edge-contrast"
/>
```

- A neutral edge, without `ak-edge-<color>`, is black on light parent layers and white on dark ones with the default push. The floor makes it plain black or white, without the tint of the layer, and raises its alpha, and a requested alpha above the floor stays. Over a saturated fill on a dark parent layer, the floor can't measure the fill exactly, so it measures a gray that is never lighter than the fill, and the alpha can still end up higher than the edge needs, most over red, pink, and purple fills. It measures a border as painted over the element's own background and a ring from `ak-frame-ring` as painted over the parent layer, so it holds for raised and recessed fields. A white ring around a field that is lighter than a saturated dark parent layer can stay well under the floor, at about 2.5:1 on `red-700`, because the floor knows only the luminance of the parent layer. Use `ak-frame-border` or `ak-frame-bordering` there. It assumes the default push to black or white, so a neutral edge with `ak-edge-raw` or a smaller `ak-edge-push-*` keeps its color and can stay under the floor.
- An edge with a color becomes solid. Its lightness moves toward the floor, keeping its chroma and hue where the sRGB gamut allows, so it can land a little over it. Pair the color with `ak-edge-raw` or `ak-edge-push-0`, because the default push moves the color to black or white first. The floor measures the color clipped to the sRGB gamut, as it paints. A color that passes there keeps its color, even outside sRGB, and a color that has to move is clipped. `ak-edge-inherit` also counts as a color, so leave the floor off on an edge that inherits.
- The [`contrast-more`](#accessibility) variant raises the floor to 4.5:1. [`ak-disabled`](#ak-disabled) lowers it with `--ak-disabled-contrast-scale`, to 1.5:1 by default.
- The floor follows the light or dark scheme of the parent layer. A layer without a parent layer, such as the `body` canvas, keeps its regular edge.
- The floor measures colors as browsers paint them on an sRGB display. Saturated colors often leave the sRGB gamut, so the floor measures them clipped to it.
- Firefox rounds the values that the floor carries between steps to 8 bits, so on a few parent layers, such as `ak-layer-lime-600`, its edge can land slightly under the ratio. Chrome and Safari stay at or over it.

Use it for edges that identify a control. Decorative seams, such as card borders and dividers, don't need it. The floor costs more style work than a regular edge, but only on the elements that use it.

## `ak-outline`

`ak-outline` sets an `outline-color` that pushes away from the parent layer's lightness. Pair it with Tailwind's `outline-<width>` and `outline-offset-*` utilities for focus styles.

```html
<button
  class="ak-layer ak-frame ak-frame-field/field ak-outline ak-outline-primary focus-visible:outline-2"
>
  Outlined button
</button>
```

### Setting the outline color

| Utility                    | Description                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-outline`               | Required base class.                                                                                                                                          |
| `ak-outline-<color>`       | Applies a specific outline color.                                                                                                                             |
| `ak-outline-color-<color>` | Explicit color-only alias. Useful for custom properties (`ak-outline-color-(--outline-color)`).                                                               |
| `ak-outline-<number>`      | Pushes outline lightness away from the parent layer (`0`–`100`).                                                                                              |
| `ak-outline-push-<value>`  | Explicit lightness-push alias for `ak-outline-<number>`. Useful for custom properties (`ak-outline-push-(--push)`). Arbitrary/custom-property values are raw. |
| `ak-outline-<chroma>`      | Sets chroma from a named preset.                                                                                                                              |
| `ak-outline-<hue>`         | Sets hue from a named preset.                                                                                                                                 |

### Adjustments

| Utility                          | Description                     |
| -------------------------------- | ------------------------------- |
| `ak-outline-lighten-<number>`    | Lightens the outline.           |
| `ak-outline-darken-<number>`     | Darkens the outline.            |
| `ak-outline-saturate-<number>`   | Increases chroma.               |
| `ak-outline-desaturate-<number>` | Decreases chroma.               |
| `ak-outline-warm-<number>`       | Shifts hue toward `--hue-warm`. |
| `ak-outline-cool-<number>`       | Shifts hue toward `--hue-cool`. |

### Channels and bounds

| Utility                        | Description                                                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `ak-outline-l-<value>`         | Absolute lightness (`0`–`100` for bare numbers, raw `0`–`1` for arbitrary/custom-property values).                    |
| `ak-outline-c-<value>`         | Absolute chroma (`0`–`40` for bare numbers, raw OKLCH chroma for arbitrary/custom-property values) or a named preset. |
| `ak-outline-h-<value>`         | Absolute hue. Accepts named hues or degrees, including custom properties.                                             |
| `ak-outline-h-rotate-<number>` | Rotates hue by degrees.                                                                                               |
| `ak-outline-max-<value>`       | Caps lightness or chroma.                                                                                             |
| `ak-outline-min-<value>`       | Floors lightness or chroma.                                                                                           |
| `ak-outline-max-l-<value>`     | Caps lightness specifically. Arbitrary/custom-property values are raw.                                                |
| `ak-outline-min-l-<value>`     | Floors lightness specifically. Arbitrary/custom-property values are raw.                                              |
| `ak-outline-max-c-<value>`     | Caps chroma specifically. Arbitrary/custom-property values are raw.                                                   |
| `ak-outline-min-c-<value>`     | Floors chroma specifically. Arbitrary/custom-property values are raw.                                                 |

## `ak-outset`

`ak-outset` makes an element take its color context from the layer around its parent layer. Use it on an element that paints outside its parent's box, such as a bar below a selected tab. Without it, the element adapts to its parent layer, which is not the surface behind it.

```html
<div class="ak-layer ak-layer-canvas">
  <button
    class="ak-layer ak-layer-primary relative ak-frame ak-frame-field/field"
  >
    Selected tab
    <span
      class="ak-layer ak-layer-contrast ak-outset absolute inset-x-0 -bottom-2 h-0.5"
    ></span>
  </button>
</div>
```

The bar sits on the canvas, so `ak-layer-contrast` moves it away from the canvas instead of the primary button.

| Utility     | Description                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-outset` | Reads the layer around the parent layer wherever the utilities on the same element would read the parent layer: `ak-layer` and its modifiers (including `ak-layer-mix` and `ak-layer-contrast`), `ak-text`, `ak-outline`, and `ak-edge-contrast`. |

Put `ak-outset` on a direct child of an `ak-layer` element, or on one of its pseudo-elements, such as with `after:ak-outset`. Where the parent is not a layer, the element keeps reading the nearest layer. When no layer surrounds the parent layer, the element reads the canvas color, which follows the `color-scheme` there. The `body` element is an exception: its layer color paints the canvas, so a direct child of `body` reads that color.

The values do not inherit. Descendants of an `ak-outset` element measure from their own parent layer as usual. Layer appearance variants such as `ak-dark` also keep matching the parent layer. So does the direction in which `ak-layer` moves its edge color away from the layer color, so a border on an `ak-outset` element can have less contrast with the surface behind it. `ak-edge-contrast` measures against the outer layer but keeps this direction, so it can miss its floor when one of the two layers is light and the other is dark.

To match the appearance of the outer layer on the element itself, use the [outset layer appearance variants](#outset-layer-appearance), such as `ak-outset-dark`. For example, `ak-outset-light:h-[3px] ak-outset-dark:h-[2px]` makes a bar thicker on a light surface, also when its parent layer is dark.

When the element paints over its parent instead, such as a bar with a negative offset, leave `ak-outset` out so it keeps reading the parent layer.

## `ak-frame`

`ak-frame` defines border radius, padding, margin, borders, and layout flow **relative to the parent frame**. Nested frames automatically compute concentric radii that look correct regardless of the outermost container's size. When no parent frame exists, values are treated as absolute.

See [Give isolated components their own shape](#give-isolated-components-their-own-shape) for choosing semantic radii, preserving default roundness, and implementing a square theme.

Use `ak-frame-p-*` or the combined `ak-frame-<radius>/<padding>` form when padding belongs to component chrome. This keeps padding, borders, and nested radii in the same geometry model.

```html
<!-- radius 2xl, padding 1 -->
<div class="ak-frame ak-frame-2xl/1">
  <!-- nested child, radius adjusted to be concentric with the parent, padding 4 -->
  <div class="ak-frame ak-frame-2xl/4"></div>
</div>
```

### Distance from the parent edge

A nested frame is concentric with its parent only when it is near the parent edge. The distance is the parent padding, plus the parent border, plus the margin of the nested frame. The two corners read as a pair only while the distance is less than the parent radius, so the thresholds scale with the parent radius:

| Distance                        | Radius of a nested frame that is not round                                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Up to half the parent radius    | The concentric radius: the parent radius less the distance.                                                                                                    |
| Half to twice the parent radius | The larger of half the parent radius and a line from 0 at half the parent radius to the declared radius at twice the parent radius, up to the declared radius. |
| Twice the parent radius or more | The declared radius.                                                                                                                                           |

The radius does not jump at any distance or declared radius. It is never larger than the declared radius, unless the concentric radius is larger, and that concentric radius stays at any distance. For example, a frame in a pill stays a pill. A parent radius below `0.25em`, such as a square parent, counts as `0.25em` everywhere but in the concentric radius. So a frame in it is at least `0.125em`, or its declared radius if smaller, and takes its declared radius from `0.5em` from the edge.

A round frame, such as a pill, can come back sooner than the table shows. Its roundness is the declared radius over half its height, which `ak-frame` estimates as the frame padding and border plus half a line. A frame up to a roundness of `0.75` is not round, and its line reaches the declared radius at twice the parent radius, as in the table. At a roundness of `1`, it reaches half the height at the parent radius, and between the two, the end of the line moves without a jump. Thus, `ak-frame-rounded-full` and a declared radius of half the height have the same shape. The estimate is exact for controls, which are a line plus their frame padding and border. A frame that is taller, such as a card, can count as rounder than it is. With a declared radius above three quarters and below three times the estimate, its radius comes back sooner than at twice the parent radius, and above three times the estimate, later.

```html
<div class="ak-frame ak-frame-xl/1">
  <!-- 0.25rem from the edge: concentric, 0.5rem -->
  <div class="ak-frame ak-frame-xl/2"></div>
</div>
<div class="ak-frame ak-frame-xl/3">
  <!-- 0.75rem from the edge: half the parent radius, 0.375rem -->
  <div class="ak-frame ak-frame-xl/2"></div>
</div>
<div class="ak-frame ak-frame-xl/6">
  <!-- 1.5rem from the edge: the declared radius, 0.75rem -->
  <div class="ak-frame ak-frame-xl/2"></div>
</div>
```

Add `ak-frame-force` to use the declared radius at each distance.

A frame without a declared radius or an edge, such as a wrapper that only adds padding, has no corners of its own for the frames inside it. Its own radius is only concentric, or `0` without a frame with corners above, so it can be square, and the frames inside don't follow it. They compute their radius from the nearest frame above that has corners, and their distance adds the frame margin and padding of each frame in between, which `ak-frame-m-*` and `ak-frame-p-*` set. Tailwind's `m-*` and `p-*` don't count. Without a frame with corners above, they keep their declared radius, as a frame without a parent frame does. A radius utility, `ak-frame-rounded-none`, `ak-frame-force`, `ak-frame-border`, `ak-frame-ring`, `ak-frame-bordering`, and `ak-frame-bordering-inherit` give a frame corners, and so does `ak-frame-cover`, whose corners follow the parent edge it covers. An edge from another utility, such as Tailwind's `ring` or `border`, doesn't. A panel whose corners show only through a fill or such an edge needs one of them so that the frames inside follow its corners. `ak-frame-rounded-none` keeps the radius that the panel has without it.

```html
<div class="ak-frame ak-frame-xl/4">
  <!-- No declared radius: square corners here -->
  <div class="ak-frame ak-frame-p-1">
    <!-- 1.25rem from the outer edge: 0.375rem, not the 0.125em minimum of a square parent -->
    <div class="ak-frame ak-frame-md/2"></div>
  </div>
</div>
<!-- No parent frame and no declared radius: square corners here -->
<div class="ak-frame ak-frame-p-1">
  <!-- No frame with corners above: the declared radius, 0.375rem -->
  <div class="ak-frame ak-frame-md/2"></div>
</div>
```

> [!WARNING]
> Border widths affect radius math. When a border defines the frame's rounded silhouette, always use `ak-frame-border` instead of Tailwind's `border` utility so concentric radii stay correct:
>
> ```html
> <!-- ❌: Tailwind border isn't factored into the radius calculation -->
> <div class="ak-frame ak-frame-xl/1 border">Border</div>
>
> <!-- ✅ -->
> <div class="ak-frame ak-frame-xl/1 ak-frame-border">Border</div>
> ```
>
> Side-specific borders used as a seam rather than the frame's silhouette, such as a `border-b` separator, are fine as plain Tailwind utilities. They intentionally stay out of the concentric radius math. See [Give isolated components their own shape](#give-isolated-components-their-own-shape).

### Setup

| Utility          | Description                                                                                                                                                                                                                                                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-frame`       | Required base class. Sets up the frame context for radius and padding inheritance. An isolated frame declares zero radius until a radius modifier is applied, while a nested frame may derive a concentric radius. A frame without a declared radius or an edge passes its parent frame, if it has one, to the frames inside it. |
| `ak-frame-force` | Uses the declared radius exactly, ignoring parent-frame context. With `ak-frame-inner`, it uses the declared radius plus the padding and the border.                                                                                                                                                                             |

### Radius and padding

The shortcut form `ak-frame-<radius>/<padding>` sets both values at once. The part before `/` is a radius token (`--radius-*` or an arbitrary length), and the part after is a spacing token (`--spacing-*` or a number).

```html
<div class="ak-frame ak-frame-xl/4"></div>
<!-- rounded-xl, p-4 -->
<div class="ak-frame ak-frame-[1rem]/2"></div>
<!-- r 1rem, p-2 -->
<div class="ak-frame ak-frame-card/card"></div>
<!-- --radius-card, --spacing-card -->
```

Sharing a name between radius and spacing tokens lets one modifier set both values.

| Utility                       | Description                                                                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-frame-<radius>`           | Sets border radius only. Accepts any defined `--radius-*` token (e.g. `ak-frame-xl`, `ak-frame-2xl`, or a custom `ak-frame-badge`) or arbitrary value (`ak-frame-[1rem]`). |
| `ak-frame-<radius>/<padding>` | Sets radius **and** padding. Padding accepts `--spacing-*` tokens or numeric values (`/4`).                                                                                |
| `ak-frame-rounded-<radius>`   | Alias for radius-only.                                                                                                                                                     |
| `ak-frame-rounded-none`       | Sets the declared radius to `0px`. Add `ak-frame-force` when a nested frame must remain exactly square.                                                                    |
| `ak-frame-inner`              | Adds the padding and the border of the frame to its declared radius, so the frames inside it get the declared radius.                                                      |
| `ak-frame-p-<spacing>`        | Padding only. Accepts `--spacing-*` tokens, numeric values, or arbitrary values.                                                                                           |

Add `ak-frame-inner` when the items inside set the radius, such as the options of a menu or the links of a navigation. The frame adds its padding and border to its declared radius, so the frames at its padding edge get exactly the declared radius, at any padding:

```html
<!-- lg + padding 1 + border, so the links keep lg -->
<nav class="ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border">
  <a class="ak-frame ak-frame-lg/1.5">Home</a>
</nav>
```

A frame inside with a larger declared radius can keep it when the padding is large. A ring takes no room, so the frame doesn't add it, and it doesn't add its margin either. A declared radius of zero adds nothing, so a square theme stays square. The frame still stays concentric with its parent frame, unless `ak-frame-force` sets the sum exactly.

### Margin

| Utility                 | Description                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| `ak-frame-m-<spacing>`  | Frame margin. Affects concentric radius math so nested frames stay correctly rounded after an offset. |
| `-ak-frame-m-<spacing>` | Negative frame margin (e.g. `-ak-frame-m-2`).                                                         |

### Gap

`ak-frame-gap-*` sets the gap between the children of a flex or grid frame and publishes it as `--ak-frame-gap`, also on an element that isn't a frame. A frame without `ak-frame-gap-*` publishes `0px`, so a nested frame doesn't read the gap of a frame around it. Other elements read the gap of the nearest frame or element with `ak-frame-gap-*`.

```html
<div class="ak-frame ak-frame-xl/2 ak-frame-gap-2 flex flex-col">
  <!-- Not a frame: a 0.5rem gap, the same as the frame -->
  <div class="flex gap-(--ak-frame-gap)"></div>
  <!-- A frame without ak-frame-gap-*: --ak-frame-gap is 0px -->
  <div class="ak-frame flex gap-(--ak-frame-gap)"></div>
</div>
```

To make the gap follow the frame padding, use `ak-frame-gap-(--ak-frame-padding)`.

The gap is a base style, so another gap utility on the element, such as `gap-4`, replaces it, and `--ak-frame-gap` keeps the value of `ak-frame-gap-*`. `ak-frame` doesn't set the gap, so a frame without `ak-frame-gap-*` keeps the gap of other rules. Use lengths: a percentage sets the gap, but `--ak-frame-gap` and `ak-frame-join-auto` read it as `0px`.

| Utility                  | Description                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `ak-frame-gap-<spacing>` | Gap between children. Accepts `--spacing-*` tokens, numeric values, or arbitrary values. `ak-frame-join-auto` joins items when it is zero. |

### Borders and rings

The first three utilities accept no argument (defaults to `1px`), named widths (`0`, `1`, `2`, `4`, `8`), or arbitrary values (`[3px]`).

| Utility                                             | Description                                                                                                                                                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ak-frame-border` / `ak-frame-border-<width>`       | Applies a border whose width is factored into nested-frame radius calculations.                                                                                                                |
| `ak-frame-ring` / `ak-frame-ring-<width>`           | Applies a ring with the same treatment. Rings draw outside the border-box without shifting layout.                                                                                             |
| `ak-frame-bordering` / `ak-frame-bordering-<width>` | Adaptive edge: chooses a border or ring based on parent layer appearance and the layer's explicit lighten or darken relationship, keeping surfaces visually separated across modes.            |
| `ak-frame-bordering-inherit`                        | Inherits the nearest ancestor frame border, ring, or bordering width, skipping intermediate frames that do not explicitly set one; falls back to `0px`.                                        |
| `ak-frame-backdrop` / `ak-frame-backdrop-<color>`   | Makes `ak-frame-bordering-inherit` a border. On a parent ring, it paints a backdrop under that border, so it looks like the ring over that surface. The backdrop defaults to the parent layer. |

#### Inherited borders on a parent ring

A cover frame stretches past the parent padding by its own border width, so its edge lies on the parent edge. An inherited ring there paints on the same pixels as the parent ring, which doubles the translucent edge. A border covers the parent edge instead, but it paints over the element's own surface, while a ring paints over the surface behind it.

Add `ak-frame-backdrop` beside `ak-frame-bordering-inherit` for this case. The inherited edge becomes a border, and on a parent ring it paints the parent layer under that border. The parent ring paints over the surface around the parent, so the border looks like the ring when the parent layer matches that surface, as with a parent whose `ak-layer` has no modifier or color. On a parent border, such as on dark surfaces, it is a plain border. Add `ak-edge-inherit` for the parent edge color.

```html
<div class="ak-layer ak-frame ak-frame-xl/2 ak-frame-bordering">
  <p>Ring on light surfaces, border on dark ones</p>
  <!-- Its sides look like the parent ring, even on a lighter surface -->
  <div
    class="ak-layer ak-layer-lighten-2 ak-frame ak-frame-cover ak-frame-bordering-inherit ak-frame-backdrop ak-edge-inherit"
  ></div>
</div>
```

`ak-frame-backdrop-<color>` does the same with another backdrop. It accepts theme colors, arbitrary values, and custom properties. On a parent whose layer differs from the surface around it, such as a lightened, darkened, numeric, or color layer, pass that surface, so the border still looks like the ring:

```html
<div
  class="ak-layer ak-layer-lighten-6 ak-frame ak-frame-xl/2 ak-frame-bordering [--card-surface:var(--ak-layer-parent)]"
>
  <div
    class="ak-layer ak-frame ak-frame-cover ak-frame-bordering-inherit ak-frame-backdrop-(--card-surface) ak-edge-inherit"
  ></div>
</div>
```

Several frames that form one shape can share a backdrop the same way, through a custom property from a common ancestor.

The backdrop is a background layer, and a background layer in the element's own color covers it inside the border. So `ak-frame-backdrop` sets `background-image` and `background-clip`, and a background image on the same element is not supported. On a parent ring, an `ak-layer-transparent` element paints its resolved layer, as joined frames do. Without `ak-frame-bordering-inherit`, the background layers stay transparent. Forced colors remove the background layers and the ring, and the border keeps the parent edge width.

`--ak-frame-backdrop` holds the surface under the frame edge: the parent layer under a ring, the backdrop under an inherited border on a parent ring, and the element's own layer under any other border. Paint it under custom edge drawings, such as curved corners, so they match the frame edge.

### Cover and flow

`ak-frame-cover` stretches an element past the parent's content box so the child's own content-box aligns with its parent. Useful for full-bleed images, toolbars, and embedded panels.

```html
<div class="ak-frame ak-frame-xl/4">
  <img src="hero.jpg" class="ak-frame ak-frame-cover ak-frame-start" />
  <p class="pt-4">Body that sits below the full-bleed hero.</p>
</div>
```

| Utility          | Description                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `ak-frame-cover` | Stretches the element to fill the parent content box, collapsing shared borders.            |
| `ak-frame-start` | Marks the element as the first child so `frame-cover` applies top/leading-edge rounding.    |
| `ak-frame-end`   | Marks the element as the last child so `frame-cover` applies bottom/trailing-edge rounding. |
| `ak-frame-row`   | Flags the frame as a horizontal flow (affects how `cover` / `start` / `end` compute edges). |
| `ak-frame-col`   | Flags the frame as a vertical flow.                                                         |

`ak-frame-cover` uses logical margin and radius properties so row covers follow the frame direction. Its margins are [base styles](#base-styles-and-other-utilities), so any margin utility on the same element, such as `m-*`, `mx-*`, or `ms-*`, overrides the logical stretch. Covers should also share the frame's `dir` and `writing-mode`; apply direction changes inside the cover when the content needs a different flow.

### Dividers

`ak-frame-divide` draws a border only on the sides of a frame that face a sibling in the parent flow. The first frame omits its start side, and the last frame omits its end side. On a cover frame, the parent edge stays as it is on the other sides, so a dialog footer or a header band shows one line.

```html
<div class="ak-layer ak-frame ak-frame-2xl/4 ak-frame-border flex flex-col">
  <div
    class="ak-layer ak-layer-darken-3 ak-frame ak-frame-cover ak-frame-divide"
  >
    Header
  </div>
  <p>Body</p>
  <!-- Only the top border draws -->
  <div
    class="ak-layer ak-layer-darken-3 ak-frame ak-frame-cover ak-frame-divide"
  >
    Footer
  </div>
</div>
```

| Utility                                       | Description                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `ak-frame-divide` / `ak-frame-divide-<width>` | Draws a border on the sides that face a sibling. Accepts no argument (`1px`), named widths (`0`, `1`, `2`, `4`, `8`), or arbitrary values. |
| `ak-frame-divide-inherit`                     | Takes the width of the nearest ancestor frame border, ring, or bordering, as `ak-frame-bordering-inherit` does. Falls back to `0px`.       |

The parent orientation sets the axis. In a parent with `ak-frame-row`, the frame draws its inline start and end sides, which follow the text direction. Otherwise, it draws its block start and end sides. A margin does not add sides.

The utility does not need `ak-frame-cover`. It sets the same start and end flags as `ak-frame-cover`. Siblings with the `hidden` attribute and `template` elements do not count on either side. Without a cover, the frame keeps its own radius, so the lines curve at rounded corners.

The border does not count as the frame border, so the cover stretch and the radius of nested frames stay the same. The border takes the frame edge color. Add `ak-edge-inherit` for the parent edge color, and use `border-dashed` or `border-dotted` for the line style. Do not put `ak-frame-divide` on the same element as `ak-frame-border`, `ak-frame-ring`, or `ak-frame-bordering`. Two frames with `ak-frame-divide` next to each other draw two lines between them, so put it on one of them.

### Joined surfaces

Use `ak-frame-join` on a frame and `ak-frame-join-item` on each participating child. The group must be a single row or column with no gap, in DOM order. Set `ak-frame-row` or `ak-frame-col` to match its layout. Each item needs `ak-frame` and `ak-layer` and the same declared edge width. Borders, outside rings, and adaptive bordering can participate.

Joining uses declared edge widths for overlap. Native border joins require the browser's rendered border width to match the declared width. Pixel rounding can break that alignment for fractional widths and at some zoom levels; those combinations are not supported. Use outside frame rings for fractional edges, such as `ak-frame-ring-[0.5px]`. Their shadow spread uses the declared length.

```html
<div class="ak-frame ak-frame-row ak-frame-xl/0 ak-frame-join flex">
  <button
    class="ak-layer ak-frame ak-frame-lg/2 ak-frame-border-2 ak-frame-join-item hover:ak-layer-5 hover:ak-frame-join-active"
  >
    Day
  </button>
  <button
    class="ak-layer ak-frame ak-frame-lg/2 ak-frame-border-2 ak-frame-join-item hover:ak-layer-5 hover:ak-frame-join-active"
  >
    Week
  </button>
  <button
    class="ak-layer ak-frame ak-frame-lg/2 ak-frame-border-2 ak-frame-join-item hover:ak-layer-5 hover:ak-frame-join-active"
  >
    Month
  </button>
</div>
```

The group overlaps each edge once and paints the owner's surface beneath it. This prevents translucent borders from darkening at shared boundaries. Use opaque backgrounds for joined surfaces. A translucent background, such as one that a `bg-*` utility sets, shows the edge of the neighbor beneath it. A bordered `ak-layer-transparent` item paints its resolved layer while joined; an item with no edge keeps its normal transparency. Background images extend beneath the border. Tailwind shadows, inset shadows, and outlines remain in place.

`ak-frame-join-active` gives an item ownership of both neighboring edges without changing layout. Apply it through hover, selection, or other variants. Active items paint above inactive items. When two neighbors have the same level, the later item in DOM order owns their boundary, including in RTL. Keep edge widths stable across states.

`ak-frame-join-active-*` sets an integer level, and `ak-frame-join-active` is level 1. An item owns the edges that it shares with a neighbor of a lower level. A focus outline remains separate from the edge, so a neighbor of a higher level paints over it. Give keyboard focus the highest level, then selection, then hover. Then a selected item keeps its edges while a neighbor is hovered, and a neighbor of a selected item shows all of its focus outline. When one item has more than one state, the last rule that matches sets its level. Put the rules in order from the lowest level to the highest, with the same specificity:

```css
.segment:hover {
  @apply ak-frame-join-active;
}

.segment[aria-pressed="true"] {
  @apply ak-frame-join-active-2;
}

.segment:focus-visible {
  @apply ak-frame-join-active-3;
}
```

With variant classes, Tailwind sets the order of the rules, and that order doesn't follow the levels. For example, `aria-pressed:` comes after `focus-visible:`, so `aria-pressed:ak-frame-join-active-2` replaces `focus-visible:ak-frame-join-active-3` on an item that is pressed and focused. Also add the combined variant, such as `aria-pressed:focus-visible:ak-frame-join-active-3`. It has a higher specificity, so it sets the higher level.

Joining keeps the child padding and frame radius. Inner corners become square only when the group padding resolves to zero. A padded group with a zero gap therefore keeps its inner corner radii. Add `ak-frame-join-auto` beside `ak-frame-join` to join the items only when there is no space between them. A group with `ak-frame-gap-*` joins when that gap is zero. A group without it joins when its padding is zero, for a gap that follows `--ak-frame-padding`. Equivalent zero lengths and expressions have the same result.

Joining also composes with `ak-frame-cover`. Cover stretches the outer and cross-axis edges toward the parent, while joining overlaps only the internal edges. Squared corners propagate to nested covers. The start and end flags also define the outside edges for cover.

The item utility carries its own declarations, so both group and item utilities work through `@apply` in custom CSS classes. Outside a cascade layer, keep resets for `button` elements in a layer too, as [Base styles and other utilities](#base-styles-and-other-utilities) explains:

```css
.segmented-control {
  @apply ak-frame ak-frame-row ak-frame-join flex;
}

.segment {
  @apply ak-layer ak-frame ak-frame-lg/2 ak-frame-border-2 ak-frame-join-item;
}

.segment:hover {
  @apply ak-layer-5 ak-frame-join-active;
}
```

Items with `[hidden]` do not participate. The first and last visible DOM children get the start and end flags automatically; `[hidden]` siblings and `template` elements are skipped. If the group has decoration siblings or other nonparticipating children, apply `ak-frame-start` and `ak-frame-end` to the first and last joined items. Keep nonparticipating children out of layout flow. The control-group recipe sets these flags for its controls, so a separator does not change the outer corners. For CSS-hidden items, use `[hidden]` or set the boundary flags explicitly. Do not apply joining to wrapped or reordered layouts, unequal edge widths, or items separated by in-flow content. Omit the group utility for independent surfaces, and for a nonzero gap that neither `ak-frame-gap-*` sets nor follows the frame padding.

## Variants

Variants apply utilities conditionally based on the parent layer or user preference. Use them like any Tailwind variant: `ak-dark:ak-ink-80`.

### Layer appearance

These variants are scoped to an `ak-layer` container and match based on the layer's computed lightness.

| Variant         | Matches when the parent layer is…    |
| --------------- | ------------------------------------ |
| `ak-dark`       | Dark (would render white-ish text).  |
| `ak-light`      | Light (would render black-ish text). |
| `ak-dark-high`  | The darkest tier.                    |
| `ak-dark-low`   | A dark mid-tier.                     |
| `ak-light-low`  | A light mid-tier.                    |
| `ak-light-high` | The lightest tier.                   |

Each layer appearance variant also has a `not-*` counterpart, such as
`not-ak-dark`, `not-ak-light`, and `not-ak-dark-high`.

```html
<div class="ak-layer ak-layer-canvas">
  <p class="ak-dark:ak-ink-80 ak-light:ak-ink-70">
    Appearance-adjusted secondary text.
  </p>

  <div
    class="ak-layer ak-frame ak-frame-field/field ak-frame-border ak-dark-high:ak-edge-20 ak-light-high:ak-edge-10"
  >
    Stronger edges on the darkest surfaces.
  </div>

  <p class="not-ak-dark:ak-ink-60">
    Subdued when the current layer is not dark.
  </p>
</div>
```

> `ak-dark` / `ak-light` and their band variants require a parent `ak-layer`. They're implemented as `@container` style queries, so they silently fail to match outside a layer rather than falling back to a default. Negated variants match whenever the queried layer value is absent or different, so wrap them in an `ak-layer` when relying on layer appearance.

For `::before` and `::after`, the originating element can be the query container. For example, `ak-light:before:border-t` on an `ak-layer` element draws a top border on its pseudo-element when that element's own layer is light. This also works when its layer is inverted relative to the parent.

### Outset layer appearance

These variants are for an element with [`ak-outset`](#ak-outset). They match the layer around the parent layer, in the same way as the layer appearance variants match on a direct child of that layer.

| Variant                | Matches when the layer around the parent layer is… |
| ---------------------- | -------------------------------------------------- |
| `ak-outset-dark`       | Dark.                                              |
| `ak-outset-light`      | Light.                                             |
| `ak-outset-dark-high`  | The darkest tier.                                  |
| `ak-outset-dark-low`   | A dark mid-tier.                                   |
| `ak-outset-light-low`  | A light mid-tier.                                  |
| `ak-outset-light-high` | The lightest tier.                                 |

Each of these variants also has a `not-*` counterpart, such as `not-ak-outset-dark`.

```html
<div class="ak-layer ak-layer-canvas">
  <button class="ak-layer ak-layer-primary relative ak-frame ak-frame-xl/2">
    Selected tab
    <span
      class="ak-layer ak-layer-contrast ak-outset ak-outset-light:h-[3px] ak-outset-dark:h-[2px] absolute inset-x-0 -bottom-2"
    ></span>
  </button>
</div>
```

The bar is 3px thick on a light canvas and 2px thick on a dark canvas, whatever the color of the tab.

On a direct child of a layer, these variants match the outer layer whether or not `ak-outset` applies to the element. For example, `[.ak-layer>&:not(.over)]:ak-outset` does not apply to an element with the `over` class, but these variants on it still match the outer layer. To match its parent layer instead, add the regular variants for that case, such as `[&.over]:ak-light:h-[3px] [&.over]:ak-dark:h-[2px]`.

When the parent of the element is not a layer, these variants match the nearest layer like the layer appearance variants.

### Accessibility

| Variant         | Matches when…                                                                                                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contrast-more` | The user has requested higher contrast (`@media (prefers-contrast: more)`). Automatically sets `--contrast: 100`, which pushes the lightness of `ak-text`, `ak-outline`, and layer edges farther from the layer. |

You can opt extra utilities into high-contrast mode with `contrast-more:`:

```html
<button
  class="ak-layer ak-frame ak-frame-field/field ak-frame-ring contrast-more:ak-frame-border-2"
>
  Extra border weight in high-contrast mode.
</button>
```

## Migrating to v0.2

See [`migrating-to-v02.md`](./migrating-to-v02.md) for the full list of breaking changes from the v0.1 plugin.

## Core Team

- [Diego Haz](https://bsky.app/profile/haz.dev)
- [Ben Rodri](https://bsky.app/profile/ben.ariakit.org)
- [Dani Guardiola](https://bsky.app/profile/dio.la)

## Contributing

Follow the instructions on the [contributing guide](https://github.com/ariakit/ariakit/blob/main/contributing.md).
