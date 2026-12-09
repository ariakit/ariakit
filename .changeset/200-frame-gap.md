---
"@ariakit/tailwind": patch
---

Frame gap with `ak-frame-gap-*`

`ak-frame-gap-*` sets the gap between the children of a flex or grid frame. It takes the same values as `ak-frame-p-*`. Each frame publishes its gap as `--ak-frame-gap`, so other rules can read it. A frame without `ak-frame-gap-*` publishes `0px`, so a nested frame doesn't read the gap of a frame around it, and an element inside a frame that isn't a frame reads the gap of the nearest frame.

```html
<div class="ak-frame ak-frame-xl/2 ak-frame-gap-2 flex">
  <div class="flex gap-(--ak-frame-gap)"></div>
</div>
```

The gap is a base style, like the frame padding, so another gap utility on the element, such as `gap-4`, replaces it. `ak-frame` doesn't set the gap, so frames without `ak-frame-gap-*` keep their gap.

`ak-frame-join-auto` now joins the items of a group with `ak-frame-gap-*` when that gap is zero, whatever the padding. A group without `ak-frame-gap-*` still joins when its padding is zero.

```html
<div
  class="ak-frame ak-frame-row ak-frame-xl/2 ak-frame-gap-0 ak-frame-join ak-frame-join-auto flex"
></div>
```
