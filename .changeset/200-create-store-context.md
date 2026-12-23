---
"@ariakit/react-utils": patch
---

Improved the performance of `createStoreContext`. When several contexts that it receives extend the same context, its provider components now render the provider of that context only once.
