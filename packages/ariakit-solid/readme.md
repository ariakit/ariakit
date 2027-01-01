<h1 align="center">Ariakit</h1>

<p align="center">
  Toolkit for building accessible web apps with <a href="https://www.solidjs.com">Solid</a>.
  <br>
  <a href="https://solid.ariakit.com"><strong>Explore website »</strong></a>
</p>

**Important:** This package is experimental and does not follow semantic versioning, meaning breaking changes may occur in patch and minor versions.

<br>

<div align="center">
  <a href="https://npmjs.org/package/@ariakit/solid">
    <img alt="NPM version" src="https://img.shields.io/npm/v/@ariakit/solid.svg?logo=npm&color=007acc" />
  </a>
  <a href="https://github.com/ariakit/ariakit/releases">
    <img alt="GitHub Release Date" src="https://img.shields.io/github/release-date/ariakit/ariakit?logo=github&color=007acc">
  </a>
  <a href="https://github.com/ariakit/ariakit/discussions">
    <img alt="GitHub Discussions" src="https://img.shields.io/github/discussions/ariakit/ariakit?logo=github&color=007acc">
  </a>
  <br>
  <a href="https://npmjs.org/package/@ariakit/solid">
    <img alt="NPM downloads" src="https://img.shields.io/npm/dm/@ariakit/solid.svg?logo=npm&style=social">
  </a>
  &nbsp;
  <a href="https://github.com/ariakit/ariakit/stargazers">
    <img alt="GitHub Repo stars" src="https://img.shields.io/github/stars/ariakit/ariakit?style=social">
  </a>
  &nbsp;
  <a href="https://bsky.app/profile/ariakit.com">
    <img alt="Follow Ariakit on Bluesky" src="https://img.shields.io/badge/Bluesky-0285FF?logo=bluesky&logoColor=fff">
  </a>
  &nbsp;
  <a href="https://discord.gg/WyHvnXsvMs">
    <img alt="Join the Ariakit Discord server" src="https://img.shields.io/badge/Discord-%235865F2.svg?&logo=discord&logoColor=white">
  </a>
</div>

<br>

## Development status

This experimental port targets `solid-js` and `@solidjs/web` version 2.0.6 or later in the 2.x series. The examples below use the workspace version of `@ariakit/solid`. Published releases may have a different API. Follow [Ariakit Solid #7687](https://github.com/ariakit/ariakit/issues/7687) for progress.

The [public entry points](./src/index.ts) cover the same component families as Ariakit React. Stores have `create…Store` names, such as `createMenuStore` where Ariakit React has `useMenuStore`. Call these functions inside a Solid owner so subscriptions are disposed with the component.

## Usage

Create a store inside a component. Read the accessor returned by `useStoreState` in JSX to follow changes.

```tsx
import {
  createDisclosureStore,
  Disclosure,
  DisclosureContent,
  useStoreState,
} from "@ariakit/solid";

export default function Example() {
  const store = createDisclosureStore();
  const open = useStoreState(store, "open");
  return (
    <>
      <Disclosure store={store}>
        {open() ? "Hide details" : "Show details"}
      </Disclosure>
      <DisclosureContent store={store}>
        Your order ships on Friday.
      </DisclosureContent>
    </>
  );
}
```

You can also use a [DisclosureProvider](../../app/src/docs/components/disclosure/index.solid.tsx) to share a store implicitly. To customize the underlying element, pass a callback such as `render={(props) => <button {...props} />}`. Forward the props so the component retains its events, ref and accessibility attributes.

## Core Team

- [Diego Haz](https://bsky.app/profile/haz.dev)
- [Ben Rodri](https://bsky.app/profile/ben.ariakit.org)
- [Dani Guardiola](https://bsky.app/profile/dio.la)

## Attribution

Browser testing provided by
<a href="https://www.browserstack.com" target="_blank"><img src="https://user-images.githubusercontent.com/15015324/45184727-368fbf80-b1fe-11e8-8827-08dbc80b0fb1.png" height="80" align="center"></a>

## Contributing

See the [Solid contributing guide](./contributing.md) for the implementation map, shared tests and benchmarks.
