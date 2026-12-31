# Role browser benchmarks

Run from the workspace root after installing dependencies. Install Chromium once
if Playwright hasn't downloaded it yet.

```sh
pnpm exec playwright install chromium
pnpm exec cross-env NODE_ENV=production vitest bench --config vitest.role.bench.config.ts --run
```

Use `-t 'Solid props'` or `-t 'Role.button / update'` to focus a run. The
dedicated config runs both production runtimes in headless Chromium and keeps
these measurements out of the Node benchmarks and CI timing gates.

Each sample operates on **512 buttons**. Read the **mean** column in milliseconds
per batch. Each case has 50 warmup and 200 measured iterations. Repeat the full
command on an idle machine and compare the median of at least three run means.
Small differences can change with run order, garbage collection and system load.

- **Mount** creates a root and commits the tree into a fresh, connected host.
- **Update** changes the text, title and `aria-pressed` on every button in one
  commit. React renders the keyed list again with `flushSync`. Solid updates a
  shared signal and calls `flush`. Each iteration reuses the mounted buttons.
- **Cleanup** unmounts a freshly committed root. The harness checks that the
  host is empty before removing it.

Vitest hooks check every button and isolate setup, assertions and unrelated
phases from the timed callback. The numbers cover synchronous DOM work. They
exclude waiting for paint and don't measure memory retention or input latency.

## Comparisons

The first pair renders plain `Role.button`. The second adds a stable `render`
callback and a span through React's `wrapElement` or Solid's `wrapInstance`.

The Solid cases project the same live inputs onto `Role.button`. They consume a
private `pressed` prop, derive `aria-pressed` and apply a title fallback when the
input switches to `undefined`. An explicit getter handles the fallback because
a later `undefined` overrides an earlier default in Solid 2.0.6's `merge`.

- **merge + omit** forwards the remaining props in one pass.
- **chained** models two hooks applying `merge` and `omit` in sequence.
- **getters** lists every forwarded key by hand. It only supports the fixture's
  known keys, so a speed advantage doesn't generalize to arbitrary DOM props.

These cases include rendering and updating the component. They cannot isolate
the cost of any one primitive or predict performance for deeper component trees.
