---
"@ariakit/react-components": patch
---

Changed `useFocusable`, `useCommand`, `useButton`, and other hooks built on them to return `data-focus-visible` only when the `render` prop has a component or a function. The attribute is still set on the element.
