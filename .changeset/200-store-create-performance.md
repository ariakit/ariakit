---
"@ariakit/store": patch
---

Reduced the time to create and merge stores by about **20% to 30%** in our `@ariakit/store` benchmarks, and reduced their memory use. Removing a listener while the store calls its listeners is about **16 times faster** in a store with 200 listeners.
