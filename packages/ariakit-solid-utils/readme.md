# @ariakit/solid-utils

**Important:** This package is an internal dependency of Ariakit and does not follow semantic versioning, meaning breaking changes may occur in patch and minor versions.

Shared Solid utilities used by Ariakit Solid packages.

## Contents

- [Installation](#installation)
- [API reference](#api-reference)

## Installation

```sh
npm i @ariakit/solid-utils
```

## Development status

These internal helpers target Solid 2. See the [Solid contributing guide](../ariakit-solid/contributing.md) for rendering, reactivity and testing conventions.

<!-- ariakit-docs:start -->

## API reference

- [`callEvent`](#callevent)
- [`useIsMouseMoving`](#useismousemoving)
- [`createMergedRef`](#createmergedref)
- [`createStoreContext`](#createstorecontext)
- [`createInstance`](#createinstance)
- [`HTMLProps`](#htmlprops)
- [`RenderProp`](#renderprop)
- [`WrapInstance`](#wrapinstance)
- [`Options`](#options)
- [`Props`](#props)

### `callEvent`

```ts
type Handler<E> =
  | ((event: E) => void)
  | { 0: (data: any, event: E) => void; 1: any };

function callEvent<E extends Event>(
  handler: Handler<E> | undefined,
  event: E,
): void;
```

Calls a Solid event handler, including the bound [handler, data] form.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `useIsMouseMoving`

```ts
function useIsMouseMoving(): () => boolean;
```

Tracks whether the last pointer movement was initiated by a mouse.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `createMergedRef`

```ts
function createMergedRef<T>(
  props: { ref?: JSX.Ref<T> },
  internal: JSX.RefCallback<T>,
): () => JSX.Ref<T>[];
```

Compose refs with Solid's native ref arrays. A spread can replace the ref without replacing the element. Keep the array stable on unrelated updates so Solid doesn't attach all the callbacks again.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `createStoreContext`

```ts
type Provider<T> = (props: {
  value: T | null;
  children: JSX.Element;
}) => JSX.Element;

function createStoreContext<T extends object>(
  providers?: { contexts: Provider<T>[] }[],
  scopedProviders?: { contexts: Provider<T>[] }[],
): {
  useContext: () => T | undefined;
  useScopedContext: (onlyScoped?: boolean) => T | undefined;
  useProviderContext: () => T | undefined;
  ContextProvider: {
    (props: { value: T | undefined; children?: JSX.Element }): JSX.Element;
    contexts: Provider<T>[];
  };
  ScopedContextProvider: {
    (props: { value: T | undefined; children?: JSX.Element }): JSX.Element;
    contexts: Provider<T>[];
  };
};
```

Shares a store with the contexts of the components it extends. A scoped provider marks a widget boundary so a nested widget doesn't pick up its parent's store. Items can still read the closest widget's context.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `createInstance`

```ts
function createInstance<T extends ValidComponent>(
  Type: T,
  props: Props<T>,
): import("@solidjs/web").JSX.Element;
```

Renders a tag or a substitute component inside an optional lazy wrapper. The wrapper must own the content so descendants can read its context.

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `HTMLProps`

```ts
type HTMLProps<T extends ValidComponent, P = unknown> = (keyof P extends never
  ? ComponentProps<T>
  : Omit<ComponentProps<T>, keyof P>) & {
  [key: `data-${string}`]: unknown;
};
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `RenderProp`

```ts
type RenderProp<T extends ValidComponent> = (
  props: HTMLProps<T>,
) => JSX.Element;
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `WrapInstance`

```ts
type WrapInstance = (element: () => JSX.Element) => JSX.Element;
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `Options`

```ts
interface Options<T extends ValidComponent> {
  render?: RenderProp<T>;
  wrapInstance?: WrapInstance;
}
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

### `Props`

```ts
type Props<T extends ValidComponent, P = unknown> = HTMLProps<T, P> &
  Options<T> &
  P;
```

<div align="right">
  <a href="#api-reference">&uarr; back to top</a>
</div>

<!-- ariakit-docs:end -->
