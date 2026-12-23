---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Checkbox groups use the current values

A [`FormCheckbox`](https://ariakit.com/reference/form-checkbox) or [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) in a group now keeps the other changes that the same event makes to the group, such as when a button clicks several checkboxes.

A [`MenuItemCheckbox`](https://ariakit.com/reference/menu-item-checkbox) is now unchecked when the menu [`values`](https://ariakit.com/reference/menu-provider#values) don't include its name. If you control them, include each name in the object that [`setValues`](https://ariakit.com/reference/menu-provider#setvalues) saves, or control the item with [`checked`](https://ariakit.com/reference/menu-item-checkbox#checked).
