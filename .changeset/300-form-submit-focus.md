---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Form`](https://ariakit.com/reference/form) moving focus to an invalid field long after a submission failed with no invalid field, such as when a server error was set and another field mounted later.
