---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Composite`](https://ariakit.com/reference/composite) with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus) sending a second `focus` event to the active item on the first key press after a click. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Combobox`](https://ariakit.com/reference/combobox).
