---
"@ariakit/react-utils": patch
---

Reduced the React hooks of `useEvent` from three to two, and fixed `useTagName` making a component render twice when its first update comes from a timer, a network response, or a transition.
