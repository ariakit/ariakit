---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed <kbd>Tab</kbd> stopping at each radio button of a group without a checked radio in Chrome with React 19. This affected [`FormRadio`](https://ariakit.com/reference/form-radio), and [`Radio`](https://ariakit.com/reference/radio) without a [`RadioProvider`](https://ariakit.com/reference/radio-provider).
