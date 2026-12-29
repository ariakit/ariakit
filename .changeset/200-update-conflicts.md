---
"ariakit": minor
---

Updates that finish when you and Ariakit changed the same lines

In the terminal, `ariakit update` now shows both sides of each conflict and asks which lines to keep. To answer up front, or in a script, use `--mine` or `--new` without a file:

```sh
npx ariakit@latest update --mine
npx ariakit@latest update --mine --new button.tsx
```

With the MCP server, your coding agent no longer stops to ask about each file. The update keeps your lines, and gives the agent the new ones to bring into your code. The agent then tells you what it did.
