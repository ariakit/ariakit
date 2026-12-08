---
"@ariakit/tailwind": patch
---

Levels for `ak-frame-join-active`

`ak-frame-join-active-*` sets an integer level on an item of a joined group, and `ak-frame-join-active` is level 1. An item owns the edges that it shares with a neighbor of a lower level. So a selected item can keep its edges while a neighbor is hovered, and keyboard focus can take a higher level so that a neighbor doesn't cover its outline. Between two neighbors of the same level, the later item still owns the edge.

```tsx
<button className="ak-layer ak-frame ak-frame-border-2 ak-frame-join-item hover:ak-frame-join-active aria-pressed:ak-frame-join-active-2">
  Week
</button>
```
