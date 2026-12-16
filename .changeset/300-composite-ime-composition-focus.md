---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Fixed [`Combobox`](https://ariakit.com/reference/combobox) committing IME composition text early, such as typing `사과` with a Korean IME and getting `ㅅ사과`, when an item becomes active during the composition, such as through [`setActiveId`](https://ariakit.com/reference/use-combobox-store#setactiveid), including after the user moved to an item with the arrow keys. This applies to all components built on [`Composite`](https://ariakit.com/reference/composite) with [`virtualFocus`](https://ariakit.com/reference/composite-provider#virtualfocus). Thanks to [@flex-doeun](https://github.com/flex-doeun) and [@hunkyukang](https://github.com/hunkyukang).
