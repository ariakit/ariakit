---
"@ariakit/tailwind": patch
---

Inner frame radius with `ak-frame-inner`

`ak-frame-inner` makes the declared radius of a frame the radius of the frames inside it, such as the links of a navigation or the options of a menu. The frame adds its padding and border to its declared radius, so the frames at its padding edge get exactly the declared radius, at any padding.

```html
<!-- lg + padding 1 + border, so the links keep lg -->
<nav class="ak-frame ak-frame-lg/1 ak-frame-inner ak-frame-border">
  <a class="ak-frame ak-frame-lg/1.5">Home</a>
</nav>
```

A declared radius of zero adds nothing, so a square theme stays square. A ring takes no room, so the frame doesn't add it. With `ak-frame-force`, the frame takes the sum exactly. Without it, the frame stays concentric with its parent frame, like other frames.
