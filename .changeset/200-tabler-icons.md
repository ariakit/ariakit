---
"ariakit": minor
---

Tabler icons in UI components and examples

UI components and examples now import their icons from `@tabler/icons-react` instead of `lucide-react`:

```tsx
import { IconCheck } from "@tabler/icons-react";

<IconCheck aria-hidden />;
```

Keep `lucide-react` in your project while your own files import it.
