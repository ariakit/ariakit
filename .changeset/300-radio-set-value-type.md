---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed the [`setValue`](https://ariakit.com/reference/radio-provider#setvalue) type of [`RadioProvider`](https://ariakit.com/reference/radio-provider) and [`useRadioStore`](https://ariakit.com/reference/use-radio-store) rejecting a React state setter, such as the one from `useState("apple")`. The callback parameter now has the type of the value that you pass. If you compare it with another value, annotate the parameter, such as `(value: string) => …`.
