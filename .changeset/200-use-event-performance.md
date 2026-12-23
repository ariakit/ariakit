---
"@ariakit/react-utils": patch
---

Removed one of the React hooks that `useEvent` calls, and fixed `useTagName` making a component render twice when its first update comes from a timer, a network response, or a transition.
