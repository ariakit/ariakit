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

16. [Versioning](#versioning)
17. [Writing end-to-end tests](#writing-end-to-end-tests)
18. [Reviewing visual changes](#reviewing-visual-changes)
19. [Linting and formatting](#linting-and-formatting)

<br>

---

<br>

## Cloning the repository

[Fork Ariakit](https://github.com/ariakit/ariakit/fork) and clone your fork. Replace `YOUR-USERNAME` with your GitHub username.

```bash
git clone https://github.com/YOUR-USERNAME/ariakit.git
```

If you're a collaborator, you can clone `ariakit/ariakit` directly.

Alternatively, you can [open the project in Gitpod](https://gitpod.io/#https://github.com/ariakit/ariakit) and skip to [Creating a component](#creating-a-component).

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

> If you're on Windows, we recommend using [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) or [Gitpod](https://gitpod.io/#https://github.com/ariakit/ariakit).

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

One of the goals of having use cases written like that is so we can write automated tests for them. Instead of testing the Ariakit components directly, we're testing the examples that represent the way people use Ariakit components.

> We use [`@ariakit/test`](packages/ariakit-test), which is a wrapper around [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) with some additional features to ensure that events like clicks and key presses work similarly to actual user events.

Let's mirror the behavior in a top-level app sandbox:

`app/src/sandbox/my-component/index.react.tsx`

```tsx
import { MyComponent } from "@ariakit/react-components/my-component/my-component";

export default function Example() {
  return <MyComponent>My component</MyComponent>;
}
```

Then create an integration test next to the app-owned fixture:

`app/src/sandbox/my-component/test.ts`

```tsx
import { q } from "@ariakit/test";

test("my component", () => {
  expect(q.text("My component")).toBeInTheDocument();
});
```

Now run the following command in your terminal to watch the test results:

```bash
pnpm test watch my-component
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

Once the change lands on `main`, the `Publish` PR will be automatically created/updated with the new changes. Once we merge this PR, the affected packages will be automatically published to npm and the [changelog](packages/ariakit-react/CHANGELOG.md) will be updated.

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Writing end-to-end tests

Most of the time, we'll write unit and integration tests as described on [Testing the example](#testing-the-example). Those tests simulate real user interactions, but they don't run in the browser. The example test suites use [happy-dom](https://github.com/capricorn86/happy-dom), which implements JavaScript DOM APIs in a Node.js environment. Where happy-dom diverges from real browsers, shims in `@ariakit/test` smooth over the gaps.

Combined with the [`@ariakit/test`](packages/ariakit-test) package, this is more than enough for most cases. However, sometimes we need a real browser to test specific interactions with our examples that aren't supported in these environments. For those cases, we use [Playwright](https://playwright.dev).

Let's create an end-to-end test for our example:

`app/src/sandbox/my-component/test-browser.ts`

```ts
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("my component", async ({ q }) => {
    await test.expect(q.text("My component")).toBeVisible();
  });
});
```

Build the app, then run the Chrome project. Replace `my-component` with the name of your sandbox, or omit it to run all browser tests:

```bash
pnpm run build-app
pnpm -F app run test-chrome my-component
```

Use `pnpm run preview-app` to preview the build.

Each app has one `build` script that produces its Cloudflare Worker. `build-app` runs both builds concurrently with `pnpm -F app -F nextjs --no-sort run build`. The app builds consume workspace source files, so they do not need to wait for each other. Library builds retain their dependency order.

The `dev` and `preview` tasks have no prerequisites in `pnpm-workspace.yaml`, so pnpm starts both servers together. `dev-app` also selects available ports and watches package files. Stop the command to stop both servers.

You can also run the tests in headed mode:

```bash
pnpm -F app run test-chrome-headed my-component
```

Or in debug mode:

```bash
pnpm -F app run test --project=chrome --debug my-component
```

<div align="right">
    <a href="#advanced-tutorial">&uarr; back to top</a></b>
</div>

## Reviewing visual changes

The native CI `Plan` job selects the checks needed for your pull request. If `Plan CI` reports `app=false`, the final step runs `visonaut submit --no-visual`. This command uses the Plan job's signed CI identity. Visonaut validates the run, attempt, and tested commit before completing the check without capturing images.

If Plan reports `app=true`, `App / Visual Capture (chrome)`, `App / Visual Capture (firefox)`, `App / Visual Capture (safari-1)`, and `App / Visual Capture (safari-2)` run visual tests in Chrome, Firefox, and Safari. The two Safari jobs each run one Playwright shard of the Safari tests. They all upload capture images and metadata as ordinary GitHub artifacts, which are kept for one day on pull requests and seven days on pushes to `main`. Anyone who can download these artifacts can read their contents.

`App / Visual Submit` submits all capture shards:

```sh
visonaut submit --shard chrome --shard firefox --shard safari-1 --shard safari-2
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
