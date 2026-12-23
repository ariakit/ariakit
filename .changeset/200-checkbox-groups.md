---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster and more reliable checkbox groups

[`FormCheckbox`](https://ariakit.com/reference/form-checkbox) elements with the same [`name`](https://ariakit.com/reference/form-checkbox#name), and [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) elements with the same [`name`](https://ariakit.com/reference/menu-item-checkbox#name), can share an array value. When one of them changes, the others no longer render again. In Chrome benchmarks that compare all the changes in this version with the previous one, toggling 10 of 300 form checkboxes takes about 86% less script and rendering time, and checking 10 of 100 menu items takes about 75% less.

These groups also use the current values instead of the ones from their last render:

- **Changes in the same event are kept.** A [`FormCheckbox`](https://ariakit.com/reference/form-checkbox) now keeps the other changes that the same event makes to the group. For example, a button that clicks several checkboxes in its event handler now adds all their values. Before, only the last one was added.

- **Array changes in `onChange` are kept.** When the [`onChange`](https://ariakit.com/reference/menu-item-checkbox#onchange) prop of a [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) sets the array of the same group, the item now adds or removes only its own value instead of replacing the array.

- **Removed values uncheck the menu items.** When the value of a group is removed from the menu [`values`](https://ariakit.com/reference/menu-provider#values), such as with `setValues({})`, its [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) elements no longer stay checked.

- **Controlled values decide the checked state of menu items.** When a controlled [`values`](https://ariakit.com/reference/menu-provider#values) doesn't include the name of a [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox), the item stays unchecked. Include each name in the object that [`setValues`](https://ariakit.com/reference/menu-provider#setvalues) saves, or control the item with [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked).
