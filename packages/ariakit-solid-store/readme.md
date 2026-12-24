# @ariakit/solid-store

**Important:** This package is an internal dependency of Ariakit and does not follow semantic versioning, meaning breaking changes may occur in patch and minor versions.

Solid-facing entrypoint for Ariakit store primitives. This package currently re-exports the framework-agnostic store helpers from `@ariakit/store`.

## Contents

- [Installation](#installation)
- [Usage](#usage)
- [API reference](#api-reference)

## Installation

```sh
npm i @ariakit/solid-store
```

## Usage

Import store helpers from the package root:

```ts
import { createStore } from "@ariakit/solid-store";
```

This package is ESM-only and exposes a single public entrypoint.

<!-- ariakit-docs:start -->

## API reference

- [`createStore`](#createstore)
- [`setup`](#setup)
- [`init`](#init)
- [`subscribe`](#subscribe)
- [`sync`](#sync)
- [`batch`](#batch)
- [`unstable_KeyedSubscription`](#unstable_keyedsubscription)
- [`unstable_createKeyedSubscription`](#unstable_createkeyedsubscription)
- [`omit`](#omit)
- [`pick`](#pick)
- [`mergeStore`](#mergestore)
- [`throwOnConflictingProps`](#throwonconflictingprops)
- [`State`](#state)
- [`StoreOptions`](#storeoptions)
- [`StoreProps`](#storeprops)
- [`StoreState`](#storestate)
- [`Store`](#store)

### `createStore`

```ts
function createStore<S extends State>(
  initialState: S,
  ...stores: Array<Store<Partial<S>> | undefined>
): Store<S>;
```

Creates a store.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `setup`

```ts
type StoreSetup = (callback: () => void | (() => void)) => () => void;

function setup(
  store?: Store | null,
  ...args: Parameters<StoreSetup>
): ReturnType<StoreSetup>;
```

Register a callback function that's called when the store is initialized.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `init`

```ts
type StoreInit = () => () => void;

function init(
  store?: Store | null,
  ...args: Parameters<StoreInit>
): ReturnType<StoreInit>;
```

Function that should be called when the store is initialized.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `subscribe`

```ts
type Listener<S> = (state: S, prevState: S) => void | (() => void);

type Sync<S, K extends keyof S> = (
  keys: K[] | null,
  listener: Listener<Pick<S, K>>,
) => () => void;

type StoreSubscribe<S = State, K extends keyof S = keyof S> = Sync<S, K>;

function subscribe<T extends Store, K extends keyof StoreState<T>>(
  store?: T | null,
  ...args: Parameters<StoreSubscribe<StoreState<T>, K>>
): ReturnType<StoreSubscribe<StoreState<T>, K>>;
```

Registers a listener function that's called after state changes in the store.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `sync`

```ts
type Listener<S> = (state: S, prevState: S) => void | (() => void);

type Sync<S, K extends keyof S> = (
  keys: K[] | null,
  listener: Listener<Pick<S, K>>,
) => () => void;

type StoreSync<S = State, K extends keyof S = keyof S> = Sync<S, K>;

function sync<T extends Store, K extends keyof StoreState<T>>(
  store?: T | null,
  ...args: Parameters<StoreSync<StoreState<T>, K>>
): ReturnType<StoreSync<StoreState<T>, K>>;
```

Registers a listener function that's called immediately and synchronously whenever the store state changes.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `batch`

```ts
type Listener<S> = (state: S, prevState: S) => void | (() => void);

type Sync<S, K extends keyof S> = (
  keys: K[] | null,
  listener: Listener<Pick<S, K>>,
) => () => void;

type StoreBatch<S = State, K extends keyof S = keyof S> = Sync<S, K>;

function batch<T extends Store, K extends keyof StoreState<T>>(
  store?: T | null,
  ...args: Parameters<StoreBatch<StoreState<T>, K>>
): ReturnType<StoreBatch<StoreState<T>, K>>;
```

Registers a listener function that's called immediately and after a batch of state changes in the store.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `unstable_KeyedSubscription`

```ts
interface unstable_KeyedSubscription<T extends Store, K> {
  /**
   * Registers a listener that's called after the value of the key changes in
   * the store.
   */
  subscribe: (store: T, key: K, listener: () => void) => () => void;
  /**
   * Call it when something reads the store outside a listener, such as a
   * component that renders. It can read a value that the subscription never
   * gets, because the store changes again before the subscription runs. The
   * next update then calls the listeners of the key.
   */
  track: (store: T, key: K) => void;
}
```

The result of `unstable_createKeyedSubscription`.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `unstable_createKeyedSubscription`

```ts
interface KeyedSubscriptionOptions<T extends Store, K, S> {
  /**
   * The store keys that `getState` reads.
   */
  storeKeys: Array<keyof StoreState<T>>;
  /**
   * Returns the state that all the keys share. Each store update calls it once,
   * not once for each key.
   */
  getState: (store: T) => S;
  /**
   * Returns the function that selects the value of a key from the state. Each
   * store update calls this function for the subscribed keys, and compares the
   * values with `Object.is`.
   */
  getSelector: (key: K) => (state: S) => unknown;
  /**
   * Returns all the keys whose value can differ between the two states, so that
   * a store update doesn't compare the values of the other keys. It can return
   * `undefined` to compare all of them, which is also the default.
   */
  getChangedKeys?: (state: S, prevState: S) => K[] | undefined;
}

function unstable_createKeyedSubscription<T extends Store, K, S>({
  storeKeys,
  getState,
  getSelector,
  getChangedKeys,
}: KeyedSubscriptionOptions<T, K, S>): unstable_KeyedSubscription<T, K>;
```

Creates a subscription for state that belongs to many keys, such as the items of a list. All the listeners of a store share one store subscription, and each update only calls the listeners of the keys whose value changed.

Example:

```ts
const selection = unstable_createKeyedSubscription({
  storeKeys: ["selectedId"],
  getState: (store: Store<{ selectedId: string }>) =>
    store.getState().selectedId,
  getSelector: (id: string) => (selectedId) => id === selectedId,
});
const unsubscribe = selection.subscribe(store, "item-1", () => {
  console.log("item-1 was selected or deselected");
});
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `omit`

```ts
type StoreOmit<
  S = State,
  K extends ReadonlyArray<keyof S> = ReadonlyArray<keyof S>,
> = (keys: K) => Store<Omit<S, K[number]>>;

function omit<T extends Store, K extends ReadonlyArray<keyof StoreState<T>>>(
  store: T,
  ...args: Parameters<StoreOmit<StoreState<T>, K>>
): ReturnType<StoreOmit<StoreState<T>, K>>;
function omit<T extends Store, K extends ReadonlyArray<keyof StoreState<T>>>(
  store?: T | null,
  ...args: Parameters<StoreOmit<StoreState<T>, K>>
): ReturnType<StoreOmit<StoreState<T>, K>> | undefined;
```

Creates a new store with a subset of the current store state and keeps them in sync.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `pick`

```ts
type StorePick<
  S = State,
  K extends ReadonlyArray<keyof S> = ReadonlyArray<keyof S>,
> = (keys: K) => Store<Pick<S, K[number]>>;

function pick<T extends Store, K extends ReadonlyArray<keyof StoreState<T>>>(
  store: T,
  ...args: Parameters<StorePick<StoreState<T>, K>>
): ReturnType<StorePick<StoreState<T>, K>>;
function pick<T extends Store, K extends ReadonlyArray<keyof StoreState<T>>>(
  store?: T | null,
  ...args: Parameters<StorePick<StoreState<T>, K>>
): ReturnType<StorePick<StoreState<T>, K>> | undefined;
```

Creates a new store with a subset of the current store state and keeps them in sync.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `mergeStore`

```ts
function mergeStore<S extends State>(
  ...stores: Array<Store<S> | undefined>
): Store<S>;
```

Merges multiple stores into a single store.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `throwOnConflictingProps`

```ts
function throwOnConflictingProps(props: AnyObject, store?: Store): void;
```

Throws when a store prop is passed in conjunction with a default state.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `State`

```ts
type State = AnyObject;
```

Store state type.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `StoreOptions`

```ts
type StoreOptions<S extends State, K extends keyof S> = Partial<Pick<S, K>>;
```

Initial state that can be passed to a store creator function.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `StoreProps`

```ts
interface StoreProps<S extends State = State> {
  /**
   * Another store object that will be kept in sync with the original store.
   *
   * Live examples:
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   */
  store?: Store<Partial<S>>;
}
```

Props that can be passed to a store creator function.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `StoreState`

```ts
type StoreState<T> = T extends Store<infer S> ? S : never;
```

Extracts the state type from a store type.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `Store`

```ts
interface Store<S = State> {
  /**
   * Returns the current store state.
   */
  getState(): S;
  /**
   * Sets a state value.
   */
  setState<K extends keyof S>(key: K, value: SetStateAction<S[K]>): void;
}
```

Store.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

<!-- ariakit-docs:end -->
