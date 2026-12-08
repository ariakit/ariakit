---
"@ariakit/react-components": minor
---

Removed `dialog/utils/orchestrate` and `dialog/utils/supports-inert`

**BREAKING** if you import from `@ariakit/react-components/dialog/utils/orchestrate` or `@ariakit/react-components/dialog/utils/supports-inert`.

These helpers moved to `@ariakit/utils`.

Before:

```ts
import { setProperty } from "@ariakit/react-components/dialog/utils/orchestrate";
import { supportsInert } from "@ariakit/react-components/dialog/utils/supports-inert";
```

After:

```ts
import { setProperty, supportsInert } from "@ariakit/utils";
```
