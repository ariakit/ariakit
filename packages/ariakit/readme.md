# Ariakit

Ariakit has accessible React components and examples, styled with Tailwind CSS. This package copies them into your project, from the terminal or with your coding agent. The files are yours to change, and an update keeps your edits.

This version is a beta, so each command has `@beta` in it.

## Start

Run this in the folder of your app:

```sh
npx ariakit@beta add dialog
```

The first time, it asks you to sign in. An Ariakit account is free. Then it copies the [Dialog](https://next.ariakit.com/react/recipes/dialog/) example into your project, with the components that it uses, and installs the npm packages that they need.

## With your coding agent

This package is also an MCP server, so that your agent can find an example, read it, and add the components. Give this to your agent:

```text
Install the Ariakit MCP server for me. Follow https://next.ariakit.com/install.md
```

## What your project needs

- React 19 or later
- Tailwind CSS 4.3.3 or later
- TypeScript 5.9 or later
- Node.js 22 or later, which runs the command

## Commands

- `npx ariakit@beta list` shows the names of all examples and components.
- `npx ariakit@beta docs dialog` prints the docs and the source of an example.
- `npx ariakit@beta add ui/dialog` adds only the component, without an example.
- `npx ariakit@beta update` moves the components to the newest version, and keeps your edits.

The [install page](https://next.ariakit.com/install/) has the steps for each editor, and help for problems.

## Version 2

Version 2 of this package had React components. They are now in [`@ariakit/react`](https://www.npmjs.com/package/@ariakit/react).
