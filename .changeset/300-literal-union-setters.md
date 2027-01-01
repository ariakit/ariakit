---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed the types of [`CheckboxProvider`](https://ariakit.com/reference/checkbox-provider), [`ComboboxProvider`](https://ariakit.com/reference/combobox-provider), [`SelectProvider`](https://ariakit.com/reference/select-provider), and their store hooks rejecting a React state setter when the state is a union of literals, such as `useState<"grid" | "list">("grid")`. The callback parameter now has the same union type. If you compare it with another value, annotate the parameter, such as `(value: string) => …`.
