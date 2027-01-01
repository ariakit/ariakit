---
"@ariakit/solid": minor
"@ariakit/solid-components": minor
"@ariakit/solid-store": patch
"@ariakit/solid-utils": minor
---

Added Dialog, Popover, Composite, Radio, Toolbar, Menubar, Form, Hovercard, Tooltip, Combobox, Select, Tab and Menu for Solid, with their stores, providers and related components. Store functions start with `create`, such as `createMenuStore`.

Form validators and submit handlers accept an optional `{ order }` argument. Lower orders run first. Callbacks at the same order run in registration order, including when more fields mount after the first render.
