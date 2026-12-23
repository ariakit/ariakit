---
"@ariakit/tailwind": patch
---

`ak-frame` radius at each distance from the parent edge

The distances where a nested `ak-frame` changes from the concentric radius to its declared radius now scale with the parent radius. Before, they were always `0.5rem` and `1rem` from the parent edge, so some frames were too round:

```html
<div class="ak-frame ak-frame-xl/4">
  <!-- Before: 0.75rem. After: 0.4167rem -->
  <div class="ak-frame ak-frame-xl/2"></div>
</div>
```

Add `ak-frame-force` to use the declared radius at each distance.

A wrapper without a declared radius or an `ak-frame` edge, such as `ak-frame-border`, no longer gives the frames inside it its own radius. If its corners show, such as with a background or a Tailwind `border`, add `ak-frame-rounded-none` so the frames inside it still follow them.

On a frame without a parent frame, `ak-frame-m-*` and `-ak-frame-m-*` no longer change the radius.
