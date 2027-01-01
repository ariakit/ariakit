---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

`data-placement` attribute on popovers

[`Popover`](https://ariakit.com/reference/popover) and all components built on it, such as [`Menu`](https://ariakit.com/reference/menu) and [`Tooltip`](https://ariakit.com/reference/tooltip), have a `data-placement` attribute with their current placement, such as `bottom-start`. It changes when the popover flips to another side, so you can style each side in CSS without reading the state:

```css
.popover[data-placement^="top"]:not([data-enter]) {
  translate: 0 8px;
}
```

If your popovers already have a `data-placement` attribute with another value, such as only the side, give it another name, because Ariakit now sets this one.

Thanks to [@DaniGuardiola](https://github.com/DaniGuardiola) and [@ciampo](https://github.com/ciampo) for proposing the feature, and [@benrodrs](https://github.com/benrodrs) for providing a workaround.
