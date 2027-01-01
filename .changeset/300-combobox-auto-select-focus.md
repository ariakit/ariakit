---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Combobox`](https://ariakit.com/reference/combobox) with [`autoSelect="always"`](https://ariakit.com/reference/combobox#autoselect) not activating the first item when it gets focus after the items are ready, such as in a [`Dialog`](https://ariakit.com/reference/dialog) that stays mounted while it's closed, or in any [`Dialog`](https://ariakit.com/reference/dialog) on React 18. Thanks to [@Aarpit688](https://github.com/Aarpit688).
