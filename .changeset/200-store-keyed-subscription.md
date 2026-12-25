---
"@ariakit/store": patch
"@ariakit/solid-store": patch
---

Added a private function that Ariakit components use to share one store subscription between the items of a list, so each update only notifies the items that change.
