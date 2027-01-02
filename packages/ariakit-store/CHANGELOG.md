# @ariakit/store

## 0.1.15

- Updated dependencies: `@ariakit/utils@0.2.6`

## 0.1.14

- Added a private function that Ariakit components use to share one store subscription between the items of a list, so each update only notifies the items that change.
- Updated dependencies: `@ariakit/utils@0.2.5`

## 0.1.13

- Reduced the time to create and merge stores by about **20% to 30%** in our `@ariakit/store` benchmarks, and reduced their memory use. Removing a listener while the store calls its listeners is about **16 times faster** in a store with 200 listeners.
- Updated dependencies: `@ariakit/utils@0.2.4`

## 0.1.12

- Fixed `setup`, `init`, `subscribe`, `sync`, and `batch` returning `undefined` instead of a cleanup function when the store is `null` or `undefined`. They now return a function that does nothing, so calling the result no longer throws `TypeError`.
- Fixed the return types of `pick` and `omit` to include `undefined` when the store argument can be `null` or `undefined`.
- Updated dependencies: `@ariakit/utils@0.2.3`

## 0.1.11

- Updated dependencies: `@ariakit/utils@0.2.2`

## 0.1.10

- Updated dependencies: `@ariakit/utils@0.2.1`

## 0.1.9

- Updated dependencies: `@ariakit/utils@0.2.0`

## 0.1.8

- Updated dependencies: `@ariakit/utils@0.1.6`

## 0.1.7

- Updated dependencies: `@ariakit/utils@0.1.5`

## 0.1.6

- Fixed published packages omitting their build output. Thanks to [@shahednasser](https://github.com/shahednasser).

## 0.1.5

- Fixed store subscriptions to respond consistently to updates made with `NaN` keys.

## 0.1.4

### Fixed merged stores to keep values in sync when `sync` listeners update parent

stores during initialization, including composed stores used by
[`Select`](https://ariakit.com/reference/select) and
[`Combobox`](https://ariakit.com/reference/combobox).

### Other updates

- Fixed `subscribe` callbacks registered for all keys during a keyed store dispatch so they observe the in-flight update.
- Fixed `sync` and `batch` to run a listener's pending cleanup before re-registering the same listener.
- Fixed `init` cleanups so repeated or stale calls do not rerun store setup teardowns.
- Fixed `createStore` to keep parent stores in sync when a parent listener rewrites a value during a multi-parent fan-out.
- Fixed store listener cleanup disposal so synchronous store updates during unsubscribe do not rerun detached listeners.
- Updated dependencies: `@ariakit/utils@0.1.4`

## 0.1.3

- Fixed initialized child stores to avoid notifying listeners twice when they update shared parent state.
- Updated dependencies: `@ariakit/utils@0.1.3`

## 0.1.2

- Improved store update performance with a focus on listener dispatch, microtask batching, and merged store initialization.
- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Updated dependencies: `@ariakit/utils@0.1.2`

## 0.1.1

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/utils@0.1.1`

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

- Updated dependencies: `@ariakit/utils@0.1.0`

## 0.0.0

Initial release.
