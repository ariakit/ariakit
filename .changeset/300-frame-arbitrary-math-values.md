---
"@ariakit/tailwind": patch
---

Arbitrary math values in frame margins and edge widths

`ak-frame-m-*`, `-ak-frame-m-*`, `ak-frame-border-*`, `ak-frame-ring-*`, `ak-frame-bordering-*`, and `ak-frame-divide-*` now use arbitrary math values, such as `calc()`, `min()`, and `max()`, as raw values, as `ak-frame-p-*` and the native Tailwind utilities do. Before, they scaled these values like numbers, so a value with a length, such as `ak-frame-m-[calc(1em+2px)]` or `ak-frame-border-[max(1px,0.1em)]`, resolved to `0px`.

Plain arbitrary numbers keep their meaning: `ak-frame-m-[2]` still uses the spacing scale, and `ak-frame-border-[3]` is still `3px`. To scale a math value that returns a number, add the `number:` hint:

```html
<div class="ak-frame ak-frame-m-[number:calc(var(--level)*2)]"></div>
```
