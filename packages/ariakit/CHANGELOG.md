# ariakit

## 3.0.0-beta.2

### Design rules for your coding agent

The MCP server has a new tool, `guide`, that gives your agent rules for the design of a screen, such as a dashboard, a form, or a settings page. They cover what comes first, layout, content, navigation, actions, and words, and leave the colors and fonts to your project.

The agent reads them before it builds a whole screen with Ariakit. You can also ask for it:

```text
Read the Ariakit design guide, and then improve the settings page.
```

### Ariakit Plus for the MCP server

The MCP server you start with `ariakit mcp` now requires Ariakit Plus, including during the beta. This applies to earlier versions too. A free Ariakit account still lets you run CLI commands like `ariakit list` in a terminal or a script.

### Fewer and smaller files in your project

`ariakit add` now writes only the code that your components need, in one folder. For example, a button has three files, with its styles merged into one style recipe:

```sh
npx ariakit@latest add ui/button
# button.tsx, button.css, and ui.css
```

When you add another component, the code that both share moves to a file for both. Your edits stay. If you edited code that has to come apart, `add` asks what to do. To answer up front, use `--edited keep` or `--edited split`.

The start of your stylesheet now has the imports, the theme, and the rules for the whole page, so you can change them there. `ariakit docs` shows a component as `add` writes it into your project.

A project from an earlier beta has to start again: delete `ariakit.json` and the Ariakit files, and add the components again. There is no `utils` folder any more, so `add` has no `--folder utils=` and `--import utils=`.

### Tabler icons in UI components and examples

UI components and examples now import their icons from `@tabler/icons-react` instead of `lucide-react`:

```tsx
import { IconCheck } from "@tabler/icons-react";

<IconCheck aria-hidden />;
```

Keep `lucide-react` in your project while your own files import it.

### UI components with Ariakit Plus

Some UI components now need Ariakit Plus, as some examples do. `list` marks them, and `add` says what you can add without it.

When a file in your project needs Ariakit Plus in a new version, `update` keeps your last free file and says so.

### Updates that finish when you and Ariakit changed the same lines

In the terminal, `ariakit update` now shows both sides of each conflict and asks which lines to keep. To answer up front, or in a script, use `--mine` or `--new` without a file:

```sh
npx ariakit@latest update --mine
npx ariakit@latest update --mine --new button.tsx
```

With the MCP server, your coding agent no longer stops to ask about each file. The update keeps your lines, and gives the agent the new ones to bring into your code. The agent then tells you what it did.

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
