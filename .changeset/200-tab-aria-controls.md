---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Changed [`Tab`](https://ariakit.com/reference/tab) to set `aria-controls` only while the tab is selected. If your code reads this attribute from other tabs, use the [`panel`](https://ariakit.com/reference/use-tab-store#panel) function of the tab store instead. In tests, you can usually find the panel by its `aria-labelledby` attribute, which has the `id` of the tab.
