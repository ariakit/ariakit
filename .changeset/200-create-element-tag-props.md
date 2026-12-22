---
"@ariakit/react-utils": patch
---

Reduced the renders of components with props that depend on the tag of their element. `createElement` can now get these props from the component hook before the first render.
