---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`HovercardAnchor`](https://ariakit.com/reference/hovercard-anchor) in Chrome showing its hovercard again after a click with [`hideOnClick`](https://ariakit.com/reference/hovercard-anchor#hideonclick), or after Escape, when the mouse moved from a `::before` pseudo-element of the anchor, such as a larger hit area, into the anchor. This also applies to [`TooltipAnchor`](https://ariakit.com/reference/tooltip-anchor).
