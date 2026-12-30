# Ariakit

Ariakit has accessible React components and examples, styled with Tailwind CSS. This package copies them into your project, from the terminal or with your coding agent. The files are yours to change, and an update keeps your edits.

This version is a beta. Always write `@latest`, because without it, `npx` can use an older version that your project has.

## Start

Run this in the folder of your app:

```sh
npx ariakit@latest add dialog
```

The first time, it asks you to sign in. An Ariakit account is free. Then it copies the Dialog example into your project, with the UI components that it uses, and installs the npm packages that they need.

The files have only the code that your components need. When you add another component, the code that both share moves to a file for both, and your edits stay.

## With your coding agent

The MCP server in this package requires Ariakit Plus. Your agent can find an example, read it, and add the components. It also gets design rules for the screens of your app. Give this prompt to your agent.

```text
Install the Ariakit MCP server for me, for all my projects. It starts with this command: npx -y ariakit@latest mcp
```

Then start a new session, and ask it to add a dialog with Ariakit.

## What your project needs

- React 19 or later
- Tailwind CSS 4.3.3 or later
- Node.js 22 or later, which runs the command

## Commands

- `npx ariakit@latest list` shows the names of all examples and UI components.
- `npx ariakit@latest docs dialog` prints the docs and the source of an example.
- `npx ariakit@latest add ui/dialog` adds only the UI component, without an example.
- `npx ariakit@latest update` moves the UI components to the newest version, and keeps your edits. When you and Ariakit changed the same lines, it asks which ones to keep.

`npx ariakit@latest --help` shows all commands, and the address of the install page, which has the steps for each editor, Ariakit Plus, and help for problems.

## Version 2

Version 2 of this package had React components. Most of them are now in [`@ariakit/react`](https://www.npmjs.com/package/@ariakit/react).
