# Working on Ariakit Solid

Start with the [repository setup](../../contributing.md). Keep the Solid and React examples close enough that the same test can drive either one.

## Comparing a component

1. Find the component and its props helper in [React components](../ariakit-react-components/src) and [Solid components](../ariakit-solid-components/src). The relative paths match, for example `disclosure/disclosure-content.tsx`. Check the shared behavior in [core components](../ariakit-components/src) before porting a React effect.
2. Trace the inputs that can change after mount, including the store, the rendered element and the event handlers. Compare defaults, cancellation, DOM attributes and cleanup when a prop changes or disappears. Add a shared example test for any difference that could affect users.
3. Check the [public exports](./src) and both packages' subpath exports. Keep framework-specific types and helpers internal unless they're part of the public API.

## Solid conventions

- [Rendering](../ariakit-solid-utils/src/system.tsx) uses a `render` callback and a lazy `wrapInstance`. Create children inside the wrapper so they inherit its context and cleanup scope. A reactive spread can add keys later. Only skip a dynamic path when Solid's `isStatic` proves the key is stable.
- Use `omit` for consumed options and `merge` with getters for derived values. Forward arbitrary DOM props. A later `undefined` wins in Solid 2.0.6, so put defaults in getters. Measure before adding another layer of prop processing.
- [Store bindings](../ariakit-solid-store/readme.md) initialize the core store once per owner. Use a getter for a controlled prop and an accessor like `() => props.store` for a replaceable source. Read `useStoreState` in reactive code and `getState()` for the synchronous snapshot in an event handler. Test rejected changes and cleanup of the previous subscription.
- Compare event order in a real browser. [Portal](../ariakit-solid-components/src/portal/portal.tsx) chooses a focus target on `focusin` so capture listeners can restore tab stops first. The [tab order example](../../app/src/sandbox/portal-tab-order) covers both directions. [FocusTrapRegion](../ariakit-solid-components/src/focus-trap/focus-trap-region.tsx) keeps a stable sibling so enabling the traps preserves focus even without `Element.moveBefore`.

## Verification

Run from the repository root. Add `index.solid.tsx` beside `index.react.tsx` in an example folder and use the existing browser test. Keep scenarios that require an unported component in a separate framework-specific test file.

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test --run --project solid
pnpm test --run --project solid-chrome --project react-chrome portal-tab-order
pnpm test --run --project solid-chrome --project solid-firefox --project solid-safari
pnpm exec tsc -b
```

The `solid` project runs package tests in Chromium. For server rendering, run the Astro preview tests as well. Build both apps first so Playwright can start the preview servers. The button test marks a server node before hydration, then checks identity and interaction.

```sh
pnpm build-app
pnpm --dir app test --project=chrome --project=firefox --project=safari button-perf preview-server-file
pnpm --dir app test-perf button-perf
```

Compare the [Role and prop benchmarks](../ariakit-solid-components/benchmark/readme.md) with the 300-file interaction above. The former isolates mount, update and cleanup. The latter includes browser rendering work. Record the browser, build mode and sample count with the results.

Build all four packages together. Run `clean` afterwards to restore the workspace source exports before developing or committing.

```sh
pnpm -F '@ariakit/solid*' run build
pnpm -F '@ariakit/solid*' run clean
```
