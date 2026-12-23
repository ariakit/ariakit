---
"@ariakit/tailwind": minor
---

Base styles of `ak-layer` and `ak-frame` in a nested layer

**BREAKING** if you apply `ak-layer`, `ak-frame`, `ak-frame-cover`, or `ak-frame-backdrop` with `@apply`, with `!`, or with a variant such as `sm:`, or if you use the `important` option of Tailwind.

These utilities are now in an `ak` layer inside the `utilities` layer, so another utility on the same element, such as `sr-only`, overrides them. They no longer override it with a variant either, so limit the other utility to the opposite condition:

Before:

```tsx
<div className="p-2 sm:ak-frame sm:ak-frame-p-6" />
```

After:

```tsx
<div className="max-sm:p-2 sm:ak-frame sm:ak-frame-p-6" />
```

With `@apply`, rules outside a layer and rules directly in the same layer now override them. Move element rules that are outside a layer to the `base` layer:

Before:

```css
button {
  padding: 0;
}

.segment {
  @apply ak-layer ak-frame;
}
```

After:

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

In the `base` layer, the resets of Tailwind now override them too, such as the `padding` of every element. Apply the utilities in the `components` layer instead.

In a stylesheet with `@reference`, such as a CSS module, also add `@layer theme, base, components, utilities;` before these rules.

Important declarations work the other way around. `ak-frame!` now overrides `p-4!`, and with the `important` option, `ak-layer` and `ak-frame` override the other utilities on the element, such as `ak-layer-transparent`.
