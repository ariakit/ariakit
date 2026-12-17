---
"@ariakit/tailwind": patch
---

`ak-frame` radius at each distance from the parent edge

A nested `ak-frame` took the concentric radius up to `0.5rem` from the parent edge, went in a line to its declared radius at `1rem`, and kept its declared radius from there. These fixed distances did not fit each parent radius. A button with a `12px` radius at `1rem` from the edge of a card with the same radius was as round as the card, a larger concentric radius dropped to the declared radius in one step just before `1rem`, and a pill appeared within a fraction of a pixel past `0.5rem`.

The distances now scale with the parent radius, because the two corners read as a pair only while the distance is less than the parent radius:

- **Concentric near the edge.** Up to half the parent radius from the edge, the radius is the parent radius less the distance.
- **Half the parent radius, then the declared radius.** Farther away, the radius stays at half the parent radius, or at the declared radius if that is smaller, until a line from 0 at half the parent radius passes it. The line reaches the declared radius at twice the parent radius.
- **Pills come back sooner.** A frame that draws a pill, such as one with `ak-frame-rounded-full`, is a pill again at the parent radius. Its roundness is estimated from its padding and border plus half a line, so a declared radius of half the height has the same shape as `ak-frame-rounded-full`.
- **No drop to the declared radius.** A concentric radius that is larger than the declared radius now stays at any distance, so a frame in a pill stays a pill.
- **Small parent radii.** A parent radius below `0.25em`, such as a square parent, counts as `0.25em` everywhere but in the concentric radius. So a frame in it is at least `0.125em`, or its declared radius if smaller, and takes its declared radius from `0.5em` from the edge.
- **Wrappers without a radius.** A frame without a declared radius or an edge, such as a wrapper that only adds padding, no longer gives the frames inside it its own radius, which could be almost square, or square without a parent frame. They compute their radius from the nearest frame above that has corners, and their distance adds the frame margin and padding that `ak-frame-m-*` and `ak-frame-p-*` set on each wrapper in between. Without a frame with corners above, they keep their declared radius, as a frame without a parent frame does. A radius utility, `ak-frame-rounded-none`, `ak-frame-force`, `ak-frame-border`, `ak-frame-ring`, `ak-frame-bordering`, and `ak-frame-bordering-inherit` give a frame corners, and so does `ak-frame-cover`, whose corners follow the parent edge it covers. An edge from another utility, such as Tailwind's `ring` or `border`, doesn't. Add `ak-frame-rounded-none` to a panel whose corners show only through a fill or such an edge to keep its radius for the frames inside.

```html
<div class="ak-frame ak-frame-xl/4">
  <!-- Before: 0.75rem. After: 0.4167rem. At ak-frame-xl/6: 0.75rem -->
  <div class="ak-frame ak-frame-xl/2"></div>
</div>
```

Add `ak-frame-force` to a nested frame to use its declared radius at each distance.

An `ak-frame` element without a parent frame has no parent edge, so `ak-frame-m-*` and `-ak-frame-m-*` no longer change its radius or the radius of the frames inside it.
