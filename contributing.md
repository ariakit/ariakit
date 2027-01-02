# Contributing

Thanks for helping improve Ariakit! If you're an external contributor, feel free to work on a branch in your fork and [share your changes in the issue](#sharing-your-changes). Only collaborators can open pull requests here.

> Join the [Ariakit Discord server](https://discord.gg/WyHvnXsvMs) to connect with other contributors!

## Basic tutorial

This guide is intended to help you get started with contributing to the project. By following these steps — **which should take no more than 30 minutes** —, you will understand the development process and workflow.

1. [Cloning the repository](#cloning-the-repository)
2. [Installing pnpm](#installing-pnpm)
3. [Installing dependencies](#installing-dependencies)
4. [Starting the development server](#starting-the-development-server)
5. [Creating a component](#creating-a-component)
6. [Creating the default example](#creating-the-default-example)
7. [Styling the example](#styling-the-example)
8. [Testing the example](#testing-the-example)
9. [Writing another example](#writing-another-example)
10. [Importing styles from other examples](#importing-styles-from-other-examples)
11. [Promoting the component](#promoting-the-component)
12. [Updating the examples to import from `@ariakit/react`](#updating-the-examples-to-import-from-ariakitreact)
13. [Writing the component documentation](#writing-the-component-documentation)
14. [Writing documentation for other examples](#writing-documentation-for-other-examples)
15. [Sharing your changes](#sharing-your-changes)

## Advanced tutorial

This guide covers more advanced topics. Pick the topics based on your needs.

16. [Changing Plus examples](#changing-plus-examples)
17. [Versioning](#versioning)
18. [Writing end-to-end tests](#writing-end-to-end-tests)
19. [Writing performance tests](#writing-performance-tests)
20. [Choosing the slow tests of a pull request](#choosing-the-slow-tests-of-a-pull-request)
21. [Reviewing visual changes](#reviewing-visual-changes)
22. [Linting and formatting](#linting-and-formatting)

<br>

---

<br>

## Cloning the repository

[Fork Ariakit](https://github.com/ariakit/ariakit/fork) and clone your fork. Replace `YOUR-USERNAME` with your GitHub username.

```bash
git clone https://github.com/YOUR-USERNAME/ariakit.git
```

If you're a collaborator, you can clone `ariakit/ariakit` directly.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Installing pnpm

This repository uses [pnpm workspaces](https://pnpm.io/workspaces) to manage multiple ESM projects. pnpm automatically installs the version of Node.js required by the project.

Install pnpm with the [standalone installer](https://pnpm.io/installation#using-a-standalone-script). It does not require Node.js:

```bash
curl -fsSL https://get.pnpm.io/install.sh | sh -
```

The standalone installer is not available on Intel Macs, and pnpm recommends a Node.js-based installation on Windows. See the [pnpm installation guide](https://pnpm.io/installation) for supported alternatives.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Installing dependencies

Once in the project's root directory, run the following command to install the project's dependencies:

```bash
pnpm install
```

This command also installs the project's Node.js version. Use pnpm to run Node.js with the correct version:

```bash
pnpm exec node --version
```

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Starting the development server

After installing the project's dependencies, run the following command to start the development server:

```bash
pnpm run dev
```

> If you're on Windows, we recommend using [WSL](https://learn.microsoft.com/en-us/windows/wsl/install).

Now open http://localhost:3000 in your browser to see the project's site.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Creating a component

To make a new component, create a file with the following contents:

`packages/ariakit-react-components/src/my-component/my-component.tsx`

````tsx
import type { ElementType } from "react";
import { createElement, createHook, forwardRef } from "../utils/system.tsx";
import type { Options, Props } from "../utils/types.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;

/**
 * Description for my component hook.
 * @see https://ariakit.com/components/my-component
 * @example
 * ```jsx
 * const props = useMyComponent();
 * <Role {...props} />
 * ```
 */
export const useMyComponent = createHook<TagName, MyComponentOptions>(
  function useMyComponent({ customProp = "My component", ...props }) {
    props = { children: customProp, ...props };
    return props;
  },
);

/**
 * Description for my component.
 * @see https://ariakit.com/components/my-component
 * @example
 * ```jsx
 * <MyComponent />
 * ```
 */
export const MyComponent = forwardRef(function MyComponent(
  props: MyComponentProps,
) {
  const htmlProps = useMyComponent(props);
  return createElement(TagName, htmlProps);
});

export interface MyComponentOptions<
  _T extends ElementType = TagName,
> extends Options {
  /**
   * Description for custom prop.
   */
  customProp?: string;
}

export type MyComponentProps<T extends ElementType = TagName> = Props<
  T,
  MyComponentOptions<T>
>;
````

That's the basic structure for all components in the project. This will guarantee that the component will support all the library's core features. You can take a look at other components to see more complex examples.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Creating the default example

The development workflow on this project is entirely based on examples. You can think of an example as a use case of a component. This will be used not only for development purposes, but also to show the component and its usage in the documentation.

> Every component has a default example that receives the name of the component. This default example should be a common use case, but also simple enough so it requires as few custom props as possible.

Let's create a default example for our component:

`examples/my-component/index.react.tsx`

```tsx
import { MyComponent } from "@ariakit/react-components/my-component/my-component";

export default function Example() {
  return <MyComponent />;
}
```

Each example directory also needs preview metadata:

`examples/my-component/preview.json`

```json
{
  "title": "My component"
}
```

Now open http://localhost:3000/examples/my-component to see the example in action.

The preview route itself is generated from the example files. Don't add
`preview.mdx` or `preview.astro` files manually.

Sandbox directories under `app/src/sandbox` usually don't need preview metadata.
Their preview title defaults to the folder name. Add `preview.json` to a sandbox
only when it needs metadata that can't be inferred, such as `fullscreen`, or when
the sandbox is a metadata-only preview for another framework environment like
Next.js. Metadata-only sandbox previews must declare their `frameworks`. Avoid
adding sandbox preview metadata only to provide a humanized title.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Styling the example

When necessary, you can apply styles to the example. We're using [Tailwind](https://tailwindcss.com/) to keep the styles consistent throughout the project. You will find the theme configuration in the [`website/tailwind.config.cjs`](website/tailwind.config.cjs) file.

> To use Tailwind in a CSS file rather than applying classes directly to the HTML elements, we're using the [`@apply`](https://tailwindcss.com/docs/functions-and-directives#apply) directive.
>
> Make sure you also take [dark mode](https://tailwindcss.com/docs/dark-mode) into account.

`examples/my-component/style.css`

```css
.my-component {
  @apply bg-red-600 text-white dark:bg-red-800;
}
```

Now we need to import the CSS file on the example's `index.react.tsx` file and add the class name to the respective elements:

`examples/my-component/index.react.tsx`

```tsx
import "./style.css";
import { MyComponent } from "@ariakit/react-components/my-component/my-component";

export default function Example() {
  return <MyComponent className="my-component" />;
}
```

Now open http://localhost:3000/examples/my-component to see the example with the styles applied.

You'll notice that the transpiled CSS file has been also added to editor's files so people can easily edit it directly in the browser. You can also use it to see the output CSS while applying Tailwind classes.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Testing the example

Test a component in a sandbox, a recipe, a component page example, or a figure on a Styles page. [Vitest Browser Mode](https://vitest.dev/guide/browser/) runs the test in a real browser. Playwright supplies the browser and sends the input events. You do not need to start the app.

Install the browsers after you install the dependencies.

```bash
pnpm exec playwright install chromium firefox webkit
```

For this example, create a sandbox in the app.

`app/src/sandbox/my-component/index.react.tsx`

```tsx
import { MyComponent } from "@ariakit/react-components/my-component/my-component";

export default function Example() {
  return <MyComponent>My component</MyComponent>;
}
```

Put the test in the same folder as the example. Vitest mounts a new instance before each test. If the folder has both `index.react.tsx` and `index.solid.tsx`, Vitest runs the same test for each framework.

`app/src/sandbox/my-component/chrome.test.ts`

```ts
import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows the label", async () => {
  await expect.element(page.getByText("My component")).toBeVisible();
});
```

Use [locators](https://vitest.dev/api/browser/locators) for actions and assertions. For example, use `await page.getByRole("button", { name: "Open" }).click()` to click a button. Use `await userEvent.keyboard("{Escape}")` from `vitest/browser` to press Escape. An `expect.element` assertion retries while the component updates.

The file name selects the browsers.

| File                     | Browsers                      |
| ------------------------ | ----------------------------- |
| `chrome.test.ts`         | Chromium                      |
| `chrome-firefox.test.ts` | Chromium and Firefox          |
| `safari.test.ts`         | WebKit                        |
| `browser.test.ts`        | Chromium, Firefox, and WebKit |

To test behavior of one framework, put the framework before the browsers, as in `react.chrome.test.ts`. To split the tests of one folder, put a topic first, as in `layout.browser.test.ts`. A name that does not follow this pattern fails the `test-files.test.ts` check.

To run a test again when a file changes, use watch mode.

```bash
pnpm test watch my-component
```

Use `pnpm test` to run all Vitest projects. Use `pnpm test-unit` to run the Node and package tests without the preview projects. The package tests that need a DOM, and the local style comparison tests, need Chromium.

The tests in `packages/*/src` run in Node. To run one in Chromium, because the code needs a DOM or another browser API, put `chrome` before `test` in its name, as in `events.chrome.test.ts`. Use these tests for code that is not a component, because they do not mount an example.

To select one framework and browser, use `pnpm test --project=react-chrome my-component`. To check compatibility with React 18, use `pnpm test-react18 my-component`.

The browser workers share a clipboard. For a test that copies or pastes, use `testClipboard` from `#app/test-utils/browser/clipboard.ts`. It gives the test exclusive access to the browser clipboard.

```ts
testClipboard("copies the command", async ({ clipboard }) => {
  await page.getByRole("button", { name: "Copy command" }).click();
  await expect
    .poll(() => clipboard.readText())
    .toBe("npm install @ariakit/react");
});
```

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Writing another example

A component may have multiple examples besides the default one. This is useful when you want to show a component in different contexts and props.

> Conventionally, the example names are prefixed with the component name and a short suffix. For example: `my-component-custom-prop`.

Let's create another example for our component:

`examples/my-component-custom-prop/index.react.tsx`

```tsx
import "./style.css";
import { MyComponent } from "@ariakit/react-components/my-component/my-component";

export default function Example() {
  return <MyComponent className="my-component" customProp="Hello world" />;
}
```

Since this is a separate example directory, it needs its own preview metadata:

`examples/my-component-custom-prop/preview.json`

```json
{
  "title": "My component with customProp"
}
```

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Importing styles from other examples

We can `@import` CSS files from other examples. You'll usually import the styles from the default example into the other examples so you don't need to repeat the same base styles.

`examples/my-component-custom-prop/style.css`

```css
@import url("../my-component/style.css");

.my-component {
  @apply p-4;
}
```

Now open http://localhost:3000/examples/my-component-custom-prop to see the example with the custom prop applied.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Promoting the component

So far, we've been working with the `@ariakit/react-components` package. This is where all the components — including experimental stuff — are developed. This package doesn't follow [semver](https://semver.org/), so we can introduce breaking changes on patch and minor updates. Once a component is stable enough, it's promoted to the `@ariakit/react` package.

To promote our component to the `@ariakit/react` package, we need to create a file and re-export the component from the `@ariakit/react-components` package:

`packages/ariakit-react/src/my-component.ts`

```ts
export { MyComponent } from "@ariakit/react-components/my-component/my-component";

export type {
  MyComponentProps,
  MyComponentOptions,
} from "@ariakit/react-components/my-component/my-component";
```

Finally, we must update the `index.ts` file to export the component:

`packages/ariakit-react/src/index.ts`

```ts
// ...
export * from "./my-component.ts";
// ...
```

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Updating the examples to import from `@ariakit/react`

Now that we've promoted our component to the `@ariakit/react` package, we need to update the import declarations on the examples:

`examples/my-component/index.react.tsx`

```tsx
import "./style.css";
import * as Ariakit from "@ariakit/react";

export default function Example() {
  return <Ariakit.MyComponent className="my-component" />;
}
```

`examples/my-component-custom-prop/index.react.tsx`

```tsx
import "./style.css";
import * as Ariakit from "@ariakit/react";

export default function Example() {
  return (
    <Ariakit.MyComponent className="my-component" customProp="Hello world" />
  );
}
```

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Writing the component documentation

Now that the component is part of the main library, we should write documentation for it.

We can create a markdown file in the components folder and render an anchor element pointing to the example's index file with a `data-playground` attribute. This will turn the link into a playground.

`components/my-component.md`

```markdown
# My component

<div data-description>

This is my component.

</div>

<a href="../examples/my-component/index.react.tsx" data-playground>Example</a>
```

Now open http://localhost:3000/components/my-component to see the component documentation.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Writing documentation for other examples

Unlike default examples, other examples will be primarily accessed through their own URLs (for example: http://localhost:3000/examples/my-component-custom-prop). To write documentation for them, we can create a `readme.md` file in the example's directory and follow the same convention as for the component's markdown file.

`examples/my-component-custom-prop/readme.md`

````markdown
# My component with `customProp`

<div data-description>

This is my component using `customProp`.

</div>

<a href="./index.tsx" data-playground>Example</a>

Note that we're passing the `customProp` prop to the component:

```tsx
<MyComponent className="my-component" customProp="Hello world" />
```
````

Now open http://localhost:3000/examples/my-component-custom-prop to see the example documentation.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

## Sharing your changes

If you're an external contributor, push your branch to your fork and post a link to the branch or commit in the [relevant issue](https://github.com/ariakit/ariakit/issues). You don't need to ask for write access or open a pull request.

If we accept your contribution, a maintainer will open a pull request and credit you in the description. We'll also credit you in the commit history with a [`Co-authored-by` trailer](https://docs.github.com/en/pull-requests/how-tos/commit-changes/creating-a-commit-with-multiple-authors) and in the [changeset](#versioning) if the change includes one.

Once the commit lands on `main`, it can [count toward your GitHub contributions](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference#contribution-criteria-for-commits) if the email in the trailer is linked to your account. Your GitHub `noreply` address works too.

### Submitting a pull request

If you're a collaborator, push your branch to `ariakit/ariakit` and open a pull request from that branch. If you cloned your fork, add `ariakit/ariakit` as a remote first.

We use the following naming conventions.

- Pull request titles use the [Imperative Mood](https://en.wikipedia.org/wiki/Imperative_mood) (e.g., `Add something`, `Fix something`).
- [Changesets](#versioning) use past tense verbs (e.g., `Added something`, `Fixed something`).

GitHub will run the checks for your changes. If a check fails, inspect the logs on GitHub to find the cause. You can [run the lint and formatting checks locally](#linting-and-formatting) before you push.

<div align="right">
  <a href="#basic-tutorial">&uarr; back to top</a></b>
</div>

<br>

---

<div align="center">
  ✅ Now you're ready to contribute to the project. Follow the next steps if you need more advanced instructions.
</div>

---

<br>

## Using the local CLI and MCP server

The `ariakit` package adds our components and examples to other projects. While you work on this repository, you can use it with the components and examples of your checkout, without a build or an account:

```bash
pnpm -w ariakit list
pnpm -w ariakit add dialog --cwd ../my-app
```

It has the same commands as the package, and `-w` makes it work from each folder of the repository. The first one builds the files of your checkout, which takes about 10 seconds. After that, only a change of the source builds them again.

Coding agents get the same from the MCP server `ariakit-local`. The setup is in `.mcp.json`, which Claude Code, GitHub Copilot, and Grok Build read, and in `.codex/config.toml` for Codex. Most of them first ask if you trust the folder or the server. Each worktree has its own server and its own files.

- Run `pnpm install` before you start the agent. Otherwise, the first start of the server can take too long. If it failed, connect the server again, such as with `/mcp` in Claude Code.
- After you change `packages/ariakit`, connect the server again too. A change of a component, an example, or a guide needs no new start.
- The Claude desktop app reads `.mcp.json` from the main checkout and starts the server there, also for a session in a worktree. That server then starts the one of the worktree, so the main checkout needs a recent `main` and `pnpm install` too. The last line of a `list` answer has the folder that the files come from.
- A project keeps the version of the files that it got first, as with the published package. To get the newest ones, run `pnpm -w ariakit update --cwd <project>`.
- Packages such as `@ariakit/react` still come from npm, not from your checkout.

The command does not copy our UI components as they are. It makes files with only the code that the components of a project need, and merges the style recipes that nothing else there uses. For this, the build of the files reads `packages/ariakit-ui/src`. When it finds code that it cannot take apart, such as a computed name in a style recipe, it stops with the file and the line.

For each recipe example and each Ariakit UI component, `list` with a group, such as `pnpm -w ariakit list ui`, shows a sentence that starts with "Use it". It comes from `app/src/recipes/<name>/preview.json`. In this file, `description` is the text of the example, and `componentDescription` is the text of the component with the name of the folder:

`app/src/recipes/button/preview.json`

```json
{
  "title": "Button",
  "componentDescription": "Use it for an action, such as saving a form or opening a dialog, or for a link that stands on its own, such as Sign up or Next page."
}
```

A new component needs this file even when it has no example. A folder with only this file isn't on the site.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Changing Plus examples

The recipes, the examples, the styles and components that need Ariakit Plus, and the guides that the MCP server gives to agents are in a private repository, `ariakit/plus`. It is a Git submodule in the folder `app/src/plus`. Without access to it, the folder is empty, and everything else works: the site leaves out the cards of these examples and shows its own code and page titles without their design, and only the tests that need the folder skip.

With access, work in a clone of this repository, and not of a fork. In a fork, `pnpm plus` does not find the private repository, and the CI of its pull requests gets no private files.

Get the folder in each checkout and in each worktree:

```sh
pnpm plus
```

It puts the folder on a branch with the same name as yours. Commit in the folder first, and then commit here. One push sends both parts:

```sh
# 1. The private part
git -C app/src/plus add --all
git -C app/src/plus commit -m "Update the example"

# 2. The public part, with the number of the private commit
git add --all
git commit -m "Update the button"

# 3. Git pushes the private part first
git push -u origin my-change
```

Open one pull request, here. It shows the private part as one changed line, and the status "Plus examples (private change)" links to it. After the merge, a workflow moves the `main` branch of the private repository to this commit, and deletes the private branch.

- **After you switch to another branch**, run `pnpm plus` again.
- **When the pull request has a conflict in `app/src/plus`**, another pull request with a private part came first. Run `pnpm plus main`, and push again. It brings the newest `main` into both repositories.
- **To revert a change of `main`**, create a branch, and run `pnpm plus revert <commit>`. The button on GitHub reverts only the public part, and a check stops that pull request.
- **Before you remove a worktree**, run `pnpm plus remove` in it. Git refuses to remove a worktree with these files, and with `--force` it also deletes private changes that have no commit. The private branches stay, because all worktrees share one clone.
- **After you change a private commit that you pushed already**, such as with `git commit --amend`, first run `git -C app/src/plus push --force-with-lease`.

Never copy a private file to another folder of this repository, and never paste private code into a pull request, a comment, or an issue. The checks can't find everything:

- A hook before each commit and a check in CI find exact copies only, and no files of less than 100 bytes. The hook does nothing when the folder is empty, and CI does not look for copies in a pull request from a fork.
- The logs of CI hide a line of private code only when a tool prints it on a line of its own. Parts of a line, a line after other text, such as `Error:`, and very short lines, such as `return 42;`, stay visible.

Everybody who can push a branch to this repository can read the private files through CI, also without access to `ariakit/plus`, because the tests of a pull request run its code next to these files. Give write access here only to people who may read them, and replace the key `PLUS_READ_KEY` when one of them loses it, because a run could have saved the key. A pull request from a fork gets no private files.

A recipe can be free and have Plus examples. Then only the folder of the example is private, such as `app/src/plus/recipes/dialog/steps`, and the public gallery of the recipe imports it:

```mdx
import { source as s1 } from "#app/plus/recipes/dialog/steps/preview.astro";
```

The page of a recipe is always public, in `app/src/recipes`. When all examples of the recipe need Ariakit Plus, its `index.mdx` has `plus: true`.

### Styles and components with Ariakit Plus

The folder of a style recipe or a component decides its license. The ones in `packages/ariakit-ui` are MIT, and the ones in `app/src/plus/ui`, which has the same folders, need Ariakit Plus. Only their import path is different:

```tsx
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { RollingNumber } from "#app/plus/ui/components/rolling-number.ariakit.react.tsx";
```

- **They can use the free ones, but not the other way around.** The build stops when a free recipe, a component page, or a file of `packages/ariakit-ui` imports one of them, also through a file of the site.
- **The site itself and the sandboxes in `app/src/sandbox` can use their components**, such as `CodeBlock` for the code on a page. In a checkout without access, each one shows only its content. Import them by name, and take a type from `ComponentProps`, because a missing file has no types. A test that needs the real component starts with `test.skip(...withoutPlus)`.
- **Add each new CSS file to `app/src/plus/ui/index.css`.** The site and the CLI import its files after the free ones, in this order.
- **The other files are private too.** The `componentDescription` of `ui/rolling-number` is in `app/src/plus/recipes/rolling-number/preview.json`, and its sandbox is in `app/src/plus/sandbox`.
- **The compiled CSS and JavaScript of a preview are public**, because each browser needs them. So everybody can see the class names and the rules of a style recipe. Their docs are public too: `ariakit docs` shows the comments of the components and their props. A check after each build searches the files of the site for the source. It can miss an excerpt that is short, or that has no comment, import, export, or type.
- **To move a free one here**, also move its examples, its sandbox, and its tests. The versions that are public already keep the MIT license. In a project of a person without Ariakit Plus, `ariakit update` keeps the last free file, and says why.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Versioning

When adding new features or fixing bugs, we'll need to bump the package versions. We use [Changesets](https://github.com/changesets/changesets) to do this.

> The action of adding a new example doesn't require a version bump. Only changes to the codebase that affect the public API or existing behavior (e.g., bugs) do.

Let's craft a fresh changeset file for our component. Name the file with a numeric prefix that determines its order in the changelog (lower numbers appear earlier), followed by a dash and a short kebab-case description:

- `100-` for major changes
- `200-` for minor changes, such as features and improvements
- `300-` for patch changes, such as bug fixes

While the packages are still in `v0`, mark minor and patch changes as `patch` and major changes as `minor` in the frontmatter. The numeric prefix still reflects the actual change type:

`.changeset/200-my-component.md`

```markdown
---
"@ariakit/react-components": patch
"@ariakit/react": patch
---

Added `MyComponent` component.
```

Once the change lands on `main`, the `Publish` PR will be automatically created/updated with the new changes. Once we merge this PR and the tests of the packages and the app pass for its commit on `main`, the affected packages will be automatically published to npm and the [changelog](packages/ariakit-react/CHANGELOG.md) will be updated.

The `ariakit` package in `packages/ariakit` is a beta. It gets changesets as every other package, but there, `patch` and `minor` both make the next beta, such as `3.0.0-beta.2`. A `major` changeset ends the beta and releases version `3.0.0`.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Writing end-to-end tests

Use [Vitest Browser Mode](#testing-the-example) for component behavior. Use [Playwright Test](https://playwright.dev) when the test needs a served page or a top-level browsing context. Examples include navigation, server rendering, hydration, Next.js routes, and fullscreen transitions. Mobile tests and visual captures also use Playwright Test.

For example, check that the server sends the label when JavaScript is disabled.

`app/src/sandbox/my-component/js-disabled.chrome.e2e.ts`

```ts
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("renders the label on the server", async ({ page }) => {
    await test.expect(page.getByText("My component")).toBeVisible();
  });
});
```

Use `exact: true` when you need to check the full text or accessible name, or when a substring would match another element. For example, `page.getByRole("option", { name: "Item 1", exact: true })` excludes `Item 10`.

Playwright Test files end with `.e2e.ts`. As in Vitest file names, the browsers come before it, and a topic can come first. Use `mobile.e2e.ts`, `ios.e2e.ts`, or `android.e2e.ts` for mobile devices.

Build the app, then run `pnpm test-e2e` for all Playwright projects or select a browser. This example runs the Chrome project. Replace `my-component` with the name of your sandbox. Omit it to run all end-to-end tests for Chrome.

```bash
pnpm run build-app
pnpm test-e2e-chrome my-component
```

Use `pnpm run preview-app` to preview the build.

Each app has one `build` script that produces its Cloudflare Worker. `build-app` runs both builds concurrently with `pnpm -F app -F nextjs --no-sort run build`. The app builds consume workspace source files, so they do not need to wait for each other. Library builds retain their dependency order.

The `dev` and `preview` tasks have no prerequisites in `pnpm-workspace.yaml`, so pnpm starts both servers together. `dev-app` also selects available ports and watches package files. Stop the command to stop both servers.

You can also run the tests in headed mode:

```bash
pnpm test-e2e-chrome-headed my-component
```

Or in debug mode:

```bash
pnpm test-e2e --project=chrome --debug my-component
```

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Writing performance tests

Start with a local test. Before you add it to CI, identify a regression that the existing tests could miss. Add the test to CI only if you can answer yes to all five questions.

1. Does it measure a realistic use case or a known performance problem?
2. Can it detect a regression that the other CI tests would miss?
3. Can a meaningful change exceed the [comparison thresholds](packages/ariakit-scripts/src/perf-compare.ts)?
4. Can repeated runs distinguish that change from normal variation?
5. Would the result cause a reviewer to investigate or reconsider a change?

Keep one case per distinct behavior in CI. For example, use the 10,000-item list to measure scrolling. Keep the 1,000-item list for local comparisons of how the cost grows. Include both sizes if they exercise different algorithms. Keep control cases and profiles for local investigations.

For Chrome, put `chrome.perf.ts` next to the preview. Use `app/src/tests/perfs/*.chrome.perf.ts` for full pages. Add `{ tag: "@ci" }` to each test that meets the criteria. Keep the tag out of the title because CI uses the title to match results across revisions. Explain which regression the test can detect.

```ts
// Closing the dialog can restyle its content again after the exit transition.
test("close the settings dialog", { tag: "@ci" }, async ({ perf }) => {
  await perf.measure(
    async (page) => {
      const dialog = page.getByRole("dialog", { name: "Settings" });
      await dialog.getByRole("button", { name: "Dismiss popup" }).click();
      await expect(dialog).toBeHidden();
    },
    { setup: openSettings },
  );
});
```

Keep setup outside the measurement. Wait for the interaction to finish inside `perf.measure`. See the [complete dialog test](app/src/recipes/dialog/settings/chrome.perf.ts).

The report's scripting time leaves out script in promise reactions, such as the code after an `await`, because Chromium doesn't count it.

Build both apps with `pnpm build-app`. From the repository root, run a file locally or list its CI cases with Playwright.

```sh
pnpm -F app run test-perf src/sandbox/collection-renderer-measured-perf
pnpm -F app run test-perf src/sandbox/collection-renderer-measured-perf --list --grep '@ci'
```

For Node, put the benchmark in `packages/<package>/benchmark/*.bench.ts`. Vitest uses `{ tags: "@ci" }`. Run `pnpm bench` locally or `pnpm bench --tagsFilter '@ci'` for the CI selection.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Choosing the slow tests of a pull request

CI chooses the checks of a pull request from its changed files. Labels can narrow the slow tests further:

| Label          | Tests                                                 |
| -------------- | ----------------------------------------------------- |
| `ci: chrome`   | Vitest and Playwright tests in Chrome, and on Android |
| `ci: firefox`  | Vitest and Playwright tests in Firefox                |
| `ci: safari`   | Vitest and Playwright tests in Safari, and on iOS     |
| `ci: react-18` | Vitest tests with React 18                            |
| `ci: perf`     | Performance tests                                     |

To run all tests that the changed files need, add no label. Add labels only to leave out tests that can't show a problem of the change, because with one or more of them, CI runs only the selected tests. A label never adds a test that the changed files don't need, and it never skips the other checks, such as the types, the unit tests, and the screenshots.

Each new or removed label starts CI again. Until the new run ends, GitHub still counts a `Gate` check that passed before. So before you change the labels of a pull request that passed, turn off auto-merge, and wait for the new run.

After the merge, `main` runs the browser tests and the tests with React 18 again, but not the performance tests. So if you add labels to a change that can make a page slower, include `ci: perf`.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Reviewing visual changes

The native CI `Plan` job selects the checks needed for your pull request. If `Plan CI` reports `app=false`, the final step runs `visonaut submit --no-visual`. This command uses the Plan job's signed CI identity. Visonaut validates the run, attempt, and tested commit before completing the check without capturing images.

If Plan reports `app=true`, `App / Visual Capture (chrome)`, `App / Visual Capture (firefox)`, and `App / Visual Capture (safari)` each run the visual tests of one browser. Each job uploads capture images and metadata as ordinary GitHub artifacts, which are kept for one day on pull requests and seven days on pushes to `main`. Anyone who can download these artifacts can read their contents.

Chrome captures every visual test. Firefox and Safari capture only the tests that ask for it with a tag in the title:

```ts
// Chrome only
test("page @visual", async ({ page, visual }) => {});

// Chrome and Safari
test("cards @visual @visual-safari", async ({ page, visual }) => {});
```

Add `@visual-firefox` or `@visual-safari` when that browser can draw the result in a different way, such as for a style with a rule or a workaround for the browser, or for a fix of a visual bug in it. The file name must also select the browser, such as `browser.e2e.ts`. In a browser without its tag, CI doesn't run the test, so its checks don't run there either. When a check also matters in Firefox or Safari, put it in a test without `@visual`.

Chrome also captures every preview. To capture one in Safari, add it to `app/src/tests/previews.safari.e2e.ts`.

`App / Visual Submit` submits one capture shard per browser.

```sh
visonaut submit --shard chrome --shard firefox --shard safari
```

Successful capture and Submit jobs do not approve visual changes. Check the Visonaut result. If it requires review, open the linked review and ask a maintainer to review the changes.

For local comparisons, a capture profile change does not require review when the image size and pixels are unchanged. Image size changes and profile changes with different pixels still require review.

Gate checks the results of the selected CI jobs. The separate required Visonaut check blocks merging until visual review passes. Complete any required review and wait for the Visonaut check to pass. You do not need to rerun Gate only because the visual review is complete.

If Submit fails, inspect its logs. You can rerun Submit if the tested commit is unchanged and all capture artifacts are still available. If a required capture artifact is missing or expired, select **Re-run all jobs** for the CI workflow. This runs all capture jobs and Submit again. Rerunning only Submit cannot recreate missing capture artifacts.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Linting and formatting

GitHub lints every pull request and checks its formatting. To run the same checks locally, use this command from the project's root directory:

```bash
pnpm run lint
```

This command lints the source and checks its formatting. To apply automatic fixes, run:

```bash
pnpm run lint-fix
```

The linter is type-aware, so it reads the types that Astro generates into `app/.astro`. That folder is not versioned, and `pnpm install` does not create it. `pnpm run lint` and `pnpm run lint-fix` generate it for you, and so do `pnpm run tsc` and `pnpm run dev-app`. The Git pre-commit hook generates it too, before it lints the staged files. To generate it on its own, run:

```bash
pnpm run sync-astro-types
```

Without these types, `astro:content` resolves `CollectionEntry` to `any`, which changes the verdict of the type-aware rules. The linter then reports errors in files you did not change:

```text
app/src/lib/reference-tokenizer.ts:34:27: error typescript(no-redundant-type-constituents): 'any' overrides all other types in this union type.
```

Your editor reads the same configuration. The recommended [oxc extension](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode) applies the same automatic fixes when you save a file, so generate the types after you install the dependencies. Without them, a save can remove code that the missing types make look unnecessary.

Run `pnpm run tsc` for the full type check, or `pnpm -F app run check` for Astro only. The filtered command uses the workspace task graph to generate the Worker types (`cf workers types`) before `check`. A direct `pnpm run check` inside `app` does not run task prerequisites.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>
