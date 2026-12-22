---
"@ariakit/store": patch
---

Improved the performance of creating, initializing, and destroying stores, which now also use less memory. Removing a listener while the store calls its listeners is also faster in stores with many listeners.
