---
"@ariakit/tailwind": patch
---

Inner frame radius with `ak-frame-inner`

`ak-frame-inner` makes the declared radius of a frame the radius of the frames inside it, such as the links of a navigation. The frame adds its padding and border to its own radius, so the frames at its padding edge get exactly the declared radius:

```html
<!-- lg + padding 1 + border, so the links keep lg -->
<nav class="ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border">
  <a class="ak-frame ak-frame-lg/1.5">Home</a>
</nav>
```

Inside another frame, its radius can follow the parent frame instead, unless you add `ak-frame-force`.
