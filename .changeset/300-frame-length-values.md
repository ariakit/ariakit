---
"@ariakit/tailwind": patch
---

Frame lengths from math and font-relative values

`ak-frame-m-*`, `-ak-frame-m-*`, `ak-frame-border-*`, `ak-frame-ring-*`, `ak-frame-bordering-*`, and `ak-frame-divide-*` now accept math values with a length, such as `ak-frame-m-[calc(1em+2px)]`. Before, these values resolved to `0px`.

A math value that returns a number, such as `calc(var(--level)*2)`, is no longer scaled, and now resolves to `0px`. To scale it, add the `number:` hint:

```html
<div class="ak-frame ak-frame-m-[number:calc(var(--level)*2)]"></div>
```

In Firefox, `ak-frame` lengths in `em` or `lh` that come through several custom properties now use the text size of the frame instead of its parent.
