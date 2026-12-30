# Working on Ariakit Solid

Start with the [repository setup](../../contributing.md). Keep the Solid and React examples close enough that the same test can drive either one.

## Comparing a component

1. Find the component and its props helper in [React components](../ariakit-react-components/src) and [Solid components](../ariakit-solid-components/src). The relative paths match, for example `disclosure/disclosure-content.tsx`. Check the shared behavior in [core components](../ariakit-components/src) before porting a React effect.
2. Trace the inputs that can change after mount, including the store, the rendered element and the event handlers. Compare defaults, cancellation, DOM attributes and cleanup when a prop changes or disappears. Add a shared example test for any difference that could affect users.
3. Check the [public exports](./src) and both packages' subpath exports. Keep framework-specific types and helpers internal unless they're part of the public API.

## Solid conventions

- [Rendering](../ariakit-solid-utils/src/system.tsx) uses a `render` callback and a lazy `wrapInstance`. Create children inside the wrapper so they inherit its context and cleanup scope. A reactive spread can add keys later. Only skip a dynamic path when Solid's `isStatic` proves the key is stable.
- Use `omit` for consumed options and `merge` with getters for derived values. Forward arbitrary DOM props. A later `undefined` wins in Solid 2.0.6, so put defaults in getters. Measure before adding another layer of prop processing.
- In sandbox examples, use [`styles(recipe, props)`](../../app/src/sandbox/styles.solid.ts) for Clava recipes. The helper calls `htmlObj` so Solid can diff individual CSS properties. With a string, Solid 2.0.6 rewrites `cssText` when unrelated spread props change. The [Form benchmark](../../app/src/sandbox/form-perf) exercises this when validation updates `aria-invalid` on many inputs.
- [Store bindings](../ariakit-solid-store/readme.md) initialize the core store once per owner. Use a getter for a controlled prop and an accessor like `() => props.store` for a replaceable source. Read `useStoreState` in reactive code and `getState()` for the synchronous snapshot in an event handler. Test rejected changes and cleanup of the previous subscription.
- Compare event order in a real browser. [Portal](../ariakit-solid-components/src/portal/portal.tsx) chooses a focus target on `focusin` so capture listeners can restore tab stops first. The [tab order example](../../app/src/sandbox/portal-tab-order) covers both directions. [FocusTrapRegion](../ariakit-solid-components/src/focus-trap/focus-trap-region.tsx) keeps a stable sibling so enabling the traps preserves focus even without `Element.moveBefore`.

## Review a widget

1. Start at [Dialog](../ariakit-solid-components/src/dialog/dialog.tsx) and [Popover](../ariakit-solid-components/src/popover/popover.tsx). Check which document owns the trigger and the rendered content. A new portal may have no content yet. The first focusable node in the main document can belong to a different window.
2. Follow [Composite](../ariakit-solid-components/src/composite/composite.tsx) and [ComboboxSelect](../ariakit-solid-components/src/combobox/combobox-select.tsx) for virtual focus. The input or button can retain DOM focus while an option receives keyboard events. Copying a native keyboard event wholesale can repeat a default action in WebKit. Keep the original focus destination when forwarding a blur.
3. Check [store contexts](../ariakit-solid-utils/src/store-context.tsx) when composing a widget. A provider supplies a store. A scoped provider marks the current widget for its items and allows a nested widget to use a separate store.
4. Exercise [form callback ordering](../../app/src/sandbox/form-callback-queue/index.solid.tsx) in production. Solid may share one owner between components. Native validation runs first, then hooks in registration order for equal `order` values. When a form-wide callback depends on field callbacks, give it a higher order, for example `form.useValidate(validateAll, { order: 1 })`. This also handles fields added later.

Keep the same hydration IDs on the server and client. Place browser-specific guards inside effects. Conditionally creating a render effect on Safari can shift all subsequent IDs and leave an apparently correct server preview disconnected from its event handlers.

## Verification

Run from the repository root. Put component tests in [sandbox previews](../../app/src/sandbox). Add `index.solid.tsx` beside `index.react.tsx` and share the browser test when both previews have the same behavior. Interact with the rendered preview through Vitest browser locators and `userEvent`. Keep manual mounts, simulated events and DOM mocks out of these tests. New component documentation belongs in [the app](../../app/src/docs/components), outside the legacy `examples/` directory. Reserve framework-specific files for runtime-specific assertions, such as React Strict Mode or Solid owner disposal.

```sh
pnpm exec playwright install chromium firefox webkit
pnpm test --run packages/ariakit-solid
pnpm test --run --project solid-chrome --project react-chrome portal-tab-order
pnpm test --run --project solid-chrome --project solid-firefox --project solid-safari
pnpm exec tsc -b
```

Keep package tests for logic that requires no mounted component. The `solid` project runs pure tests in Node. The `dom` project runs store tests with the browser build of Solid so effects can run. For server rendering, run the Astro preview tests as well. Build both apps first so Playwright can start the preview servers. The button test marks a server node before hydration, then checks identity and interaction.

```sh
pnpm build-app
pnpm --dir app test --project=chrome --project=firefox --project=safari button-perf preview-server-file
pnpm --dir app test --grep @solid
pnpm --dir app test-perf button-perf
PERF_TIMINGS_ONLY=true PERF_WARMUP=1 PERF_ITERATIONS=3 pnpm --dir app test-perf 'sandbox/(button|collection|combobox|composite|dialog|form|menu|tab|tooltip)-'
```

Compare the [Role and prop benchmarks](../ariakit-solid-components/benchmark/readme.md) with the 300-file interaction above. The former isolates mount, update and cleanup. The latter includes browser rendering work. Record the browser, build mode and sample count with the results.

Build all four packages together. Run `clean` afterwards to restore the workspace source exports before developing or committing.

```sh
pnpm -F '@ariakit/solid*' run build
pnpm -F '@ariakit/solid*' run clean
```
