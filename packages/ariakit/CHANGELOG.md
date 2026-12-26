# ariakit

## 3.0.0-beta.2

### UI components with Ariakit Plus

Some UI components now need Ariakit Plus, as some examples do. `list` marks them, and `add` says what you can add without it.

When a file in your project needs Ariakit Plus in a new version, `update` keeps your last free file and says so.

## 3.0.0-beta.1

### Ariakit CLI and MCP server

**BREAKING** if you import React components from this package. Most of them are now in `@ariakit/react`.

Before:

```tsx
import { Button } from "ariakit/button";
```

After:

```tsx
import { Button } from "@ariakit/react";
```

The components have changed since then, so follow the [documentation](https://ariakit.com/components) for the ones that you use.

This package is now a command that copies Ariakit UI components and examples into your project, where you can change them. It needs React 19 and Tailwind CSS 4.3.3 or later:

```sh
npx ariakit@latest add dialog
```

- `list` shows the names of all examples and UI components.
- `docs` prints the docs and the source of an example.
- `add` copies an example or a UI component, and installs the npm packages that it needs.
- `update` moves the UI components to the newest version, and keeps your edits.

The package is also an MCP server, so that your coding agent can find, read, and add them, and update the UI components. The [install page](https://next.ariakit.com/install/) has the steps for each editor. This version is a beta.
