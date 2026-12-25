---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Faster menus, tabs, and forms

The items of a [`Menu`](https://ariakit.com/reference/menu) or a [`Select`](https://ariakit.com/reference/select), and hidden [`TabPanel`](https://ariakit.com/reference/tab-panel) elements, usually no longer render again right after they mount, and typing in a form does less work. In our benchmarks:

- Opening a [`Menu`](https://ariakit.com/reference/menu) with 200 items takes **10% less time**.
- Showing 200 tabs with a [`TabPanel`](https://ariakit.com/reference/tab-panel) for each one takes **15% less time**.
- Typing in a [`Form`](https://ariakit.com/reference/form) with 200 required fields takes **15% less time**.
