---
"@ariakit/react-store": patch
---

Added an optional `shouldReset` parameter to `useStoreProps`. When it returns `false`, a new state value stays until the next render instead of being reset to the value prop right away.
