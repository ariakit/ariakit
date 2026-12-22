---
"@ariakit/store": patch
---

Improved the performance of creating and merging stores by 16% to 37% in our benchmarks, and reduced their memory use. Removing a listener while the store calls its listeners is about 19 times faster in a store with 200 listeners.
