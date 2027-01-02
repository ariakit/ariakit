# @ariakit/react-utils

## 0.2.12

- Updated dependencies: `@ariakit/utils@0.2.6`, `@ariakit/store@0.1.15`

## 0.2.11

### Component tests in jsdom and happy-dom

Components no longer have workarounds for jsdom and happy-dom. Nothing changes for your users, but tests can fail. We recommend running component tests in a real browser with [Vitest Browser Mode](https://vitest.dev/guide/browser/).

If you can't move them yet:

- In jsdom, define `ResizeObserver`, `IntersectionObserver`, and `Element.prototype.scrollIntoView` in the test setup. Older versions, such as the one in Jest 30, also need `PointerEvent` and `CSS.supports`.
- In Vitest with jsdom, also set `document.defaultView` to `jsdom.window`, and define these APIs on it.

In every environment, a simulated hover must move the pointer, such as with a new `screenX` value. With Playwright, `userEvent` from `vitest/browser` does this.

### Other updates

- Updated dependencies: `@ariakit/store@0.1.14`, `@ariakit/utils@0.2.5`

## 0.2.10

- Reduced the renders of components with props that depend on the tag of their element. `createElement` can now get these props from the component hook before the first render.
- Improved the performance of `createStoreContext`. When several contexts that it receives extend the same context, its provider components now render the provider of that context only once.
- Added `useEvents` to `@ariakit/react-utils`, which creates stable functions for several callbacks with one `useEvent` call, along with `useClientRender`, `useServerRender`, and `useHydrationEffect`, which let a component act on server and hydration renders.
- Removed one of the React hooks that `useEvent` calls, and fixed `useTagName` making a component render twice when its first update comes from a timer, a network response, or a transition.
- Updated dependencies: `@ariakit/store@0.1.13`, `@ariakit/utils@0.2.4`

## 0.2.9

- Updated dependencies: `@ariakit/utils@0.2.3`, `@ariakit/store@0.1.12`

## 0.2.8

- Updated dependencies: `@ariakit/utils@0.2.2`, `@ariakit/store@0.1.11`

## 0.2.7

- Fixed `useMetadataProps` sharing one metadata function between all calls when the React Compiler compiled the package source.

## 0.2.6

- Updated dependencies: `@ariakit/utils@0.2.1`, `@ariakit/store@0.1.10`

## 0.2.5

- Updated dependencies: `@ariakit/utils@0.2.0`, `@ariakit/store@0.1.9`

## 0.2.4

- Updated components created with `forwardRef` to drop props holding `undefined`, so passing one behaves the same as omitting it.
- Fixed `mergeProps` so an own `__proto__` prop cannot replace the merged props object's prototype in rendered [`Role`](https://ariakit.com/reference/role) elements.
- Fixed [`Checkbox`](https://ariakit.com/reference/checkbox) and other components composed with [`render`](https://ariakit.com/reference/checkbox#render) to preserve computed props when a render element receives `undefined`. Thanks to [@Jackardios](https://github.com/Jackardios).
- Updated dependencies: `@ariakit/utils@0.1.6`, `@ariakit/store@0.1.8`

## 0.2.3

- Updated dependencies: `@ariakit/utils@0.1.5`, `@ariakit/store@0.1.7`

## 0.2.2

- Fixed published packages omitting their build output. Thanks to [@shahednasser](https://github.com/shahednasser).
- Updated dependencies: `@ariakit/store@0.1.6`

## 0.2.1

- Updated dependencies: `@ariakit/store@0.1.5`

## 0.2.0

### Removed unused React utility hooks

**BREAKING** if you import `useLazyValue` or `usePreviousValue` from `@ariakit/react-utils`.

These hooks were not used by Ariakit packages and have been removed. Replace `useLazyValue` with `useInitialValue`, which accepts a lazy initializer. Inline the previous-value state pattern if you still need `usePreviousValue`.

Before:

```ts
import { useLazyValue, usePreviousValue } from "@ariakit/react-utils";

const set = useLazyValue(() => new Set());
const previous = usePreviousValue(value);
```

After:

```ts
import { useInitialValue } from "@ariakit/react-utils";
import { useState } from "react";

const set = useInitialValue(() => new Set());

const [previous, setPrevious] = useState(value);
if (value !== previous) {
  setPrevious(value);
}
```

### Other updates

- Fixed React package sourcemaps so generated mappings account for the `"use client"` directive.
- Updated dependencies: `@ariakit/utils@0.1.4`, `@ariakit/store@0.1.4`

## 0.1.3

- Fixed merged refs in React components and [`Portal`](https://ariakit.com/reference/portal) to preserve React 19 callback ref cleanup functions while still detaching refs that don't return a cleanup.
- Updated dependencies: `@ariakit/utils@0.1.3`, `@ariakit/store@0.1.3`

## 0.1.2

- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Updated dependencies: `@ariakit/store@0.1.2`, `@ariakit/utils@0.1.2`

## 0.1.1

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/utils@0.1.1`, `@ariakit/store@0.1.1`

## 0.1.0

### Added standalone utility and store packages

The shared utility and store helpers are now available as pure ESM packages with a single public entrypoint:

```ts
import { useStoreState } from "@ariakit/react-store";
import { createStore } from "@ariakit/store";
import { invariant } from "@ariakit/utils";
```

React consumers importing from `@ariakit/react` can continue to use `useStoreState` there. The standalone store packages are available for direct utility imports, and `@ariakit/react-components/store` exposes the React store helpers for component internals.

### Other updates

- Updated dependencies: `@ariakit/utils@0.1.0`, `@ariakit/store@0.1.0`

## 0.0.0

Initial release.
