---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster and more reliable `MenuItemCheckbox` groups

Checking a [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) in a group with an array value now renders only that item instead of every item with the same [`name`](https://ariakit.com/reference/menu-item-checkbox#name). In a benchmark that checks 10 of 100 items in one group, scripting and rendering take at least 26% less time.

Items also use the current menu [`values`](https://ariakit.com/reference/menu-provider#values) instead of the ones from their last render:

- **Array changes in `onChange` are kept.** When [`onChange`](https://ariakit.com/reference/menu-item-checkbox#onchange) sets the array of the same group, the item now adds or removes only its own value instead of replacing the array.

- **Removed values uncheck the items.** When the value of a group is removed, such as with `setValues({})`, its items no longer stay checked.

- **Controlled values decide the checked state.** When a controlled [`values`](https://ariakit.com/reference/menu-provider#values) doesn't include the name of an item, the item stays unchecked. Include each name in the object that [`setValues`](https://ariakit.com/reference/menu-provider#setvalues) saves, or control the item with [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked).
