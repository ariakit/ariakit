---
"@ariakit/tailwind": patch
---

Frame gap with `ak-frame-gap-*`

`ak-frame-gap-*` sets the gap between the children of a flex or grid frame. It takes the same values as `ak-frame-p-*`, and other elements inside the frame can read it from `--ak-frame-gap`:

```html
<div class="ak-frame ak-frame-xl/2 ak-frame-gap-2 flex">
  <div class="flex gap-(--ak-frame-gap)"></div>
</div>
```

`ak-frame-join-auto` joins the items of a group with `ak-frame-gap-*` when that gap is zero, whatever the padding.
