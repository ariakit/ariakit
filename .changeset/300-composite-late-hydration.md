---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed items staying in the tab order when they hydrate after their container, such as inside a `Suspense` boundary. In a list with virtual focus, this could keep <kbd>Tab</kbd> from leaving the list. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite), such as [`Select`](https://ariakit.com/reference/select), [`Tab`](https://ariakit.com/reference/tab), and [`Toolbar`](https://ariakit.com/reference/toolbar).
