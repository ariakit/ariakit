# @ariakit/solid-store

**Important:** This package is an internal dependency of Ariakit and does not follow semantic versioning, meaning breaking changes may occur in patch and minor versions.

Solid 2 bindings for [Ariakit stores](../ariakit-store).

## Contents

- [Installation](#installation)
- [Usage](#usage)
- [API reference](#api-reference)

## Installation

```sh
npm i @ariakit/solid-store @ariakit/store solid-js
```

## Usage

Call these functions inside a Solid owner. `createStore` initializes the core store once and releases it when the owner disposes. Pass reactive props as getters to keep a controlled value up to date.

```ts
import {
  createStore,
  createStoreProps,
  useStoreState,
} from "@ariakit/solid-store";
import { createStore as createCoreStore } from "@ariakit/store";
import { createSignal } from "solid-js";

function createCounter() {
  const [count, setCount] = createSignal(0);
  const props = {
    get count() {
      return count();
    },
    setCount,
  };
  const store = createStore(
    (props) => createCoreStore({ count: props.count }),
    props,
  );
  createStoreProps(store, props, "count", "setCount");

  const value = useStoreState(store, "count");
  const even = useStoreState(store, (state) => state.count % 2 === 0);
  const increment = () => store.setState("count", (prev) => prev + 1);
  return { value, even, increment };
}
```

Read `value()` or `even()` in JSX. Solid batches updates until its next flush. The core store's `getState()` returns the current snapshot synchronously.

- A controlled value stays authoritative. If the callback declines a change, the store returns to the prop value on the next Solid flush. Use `undefined` to release control.
- To follow a changing store, pass an accessor such as `() => props.store` to `useStoreState` or `createStoreProps`.
- To skip unrelated updates, pass every key a selector reads, as in `useStoreState(store, ["count"], (state) => state.count > 0)`.

<!-- ariakit-docs:start -->

## API reference

- [`createStore`](#createstore)
- [`createStoreProps`](#createstoreprops)
- [`useStoreState`](#usestorestate)

### `createStore`

```ts
function createStore<P, T extends Store>(factory: (props: P) => T, props: P): T;
```

Creates and initializes a core store once, until its Solid owner is disposed. Use `createStoreProps` for props that should stay in sync after creation.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `createStoreProps`

```ts
type Source<T> = T | Accessor<T>;

type Optional<T> = T | null | undefined;

function createStoreProps<
  S extends State,
  K extends keyof S,
  SK extends PropertyKey = never,
>(
  source: Source<Optional<Store<S>>>,
  props: Partial<Pick<S, K>> &
    Partial<Record<NoInfer<SK>, (value: S[K]) => void>>,
  key: K,
  setKey?: SK,
): void;
```

Binds a store key to a prop and an optional change callback. A value of `undefined` leaves the key uncontrolled. Pass a store accessor to change which store is bound.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `useStoreState`

```ts
type Source<T> = T | Accessor<T>;

type Optional<T> = T | null | undefined;

type StoreResult<T, V> = T extends Store ? V : undefined;

function useStoreState<T extends Optional<Store>>(
  source: Source<T>,
): Accessor<StoreResult<T, StoreState<T>>>;
function useStoreState<
  T extends Optional<Store>,
  K extends keyof StoreState<T>,
>(source: Source<T>, key: K): Accessor<StoreResult<T, StoreState<T>[K]>>;
function useStoreState<T extends Optional<Store>, V>(
  source: Source<T>,
  selector: (state: StoreResult<T, StoreState<T>>) => V,
): Accessor<V>;
function useStoreState<
  T extends Optional<Store>,
  K extends keyof StoreState<T>,
  V,
>(
  source: Source<T>,
  keys: readonly K[],
  selector: (state: StoreResult<T, Pick<StoreState<T>, K>>) => V,
): Accessor<V>;
```

Returns a Solid accessor for the whole state, one key, or a selector. Pass an accessor to follow a changing store. A missing store supplies `undefined` to the selector. A list of keys limits store notifications to those keys. Other signals read in a selector are tracked as usual.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

<!-- ariakit-docs:end -->
