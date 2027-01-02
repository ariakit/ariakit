# @ariakit/solid

## 0.2.14

- Updated dependencies: `@ariakit/solid-components@0.1.14`

## 0.2.13

- Updated dependencies: `@ariakit/solid-components@0.1.13`

## 0.2.12

- Updated dependencies: `@ariakit/solid-components@0.1.12`

## 0.2.11

- Updated dependencies: `@ariakit/solid-components@0.1.11`

## 0.2.10

- Updated dependencies: `@ariakit/solid-components@0.1.10`

## 0.2.9

- Updated dependencies: `@ariakit/solid-components@0.1.9`

## 0.2.8

### More HTML helpers for `Role`

[`Role`](https://ariakit.com/reference/role) now includes helpers for standard HTML elements such as `kbd`, `hr`, `code`, `main`, `fieldset`, and `table` in React and Solid. Each helper renders its named element and accepts its native props and ref, with the same composition options as existing helpers.

```tsx
<Role.kbd>⌘K</Role.kbd>
<Role.hr />
<Role.time dateTime="2026-09-09">September 9</Role.time>
```

### Other updates

- Updated dependencies: `@ariakit/solid-components@0.1.8`

## 0.2.7

- Updated dependencies: `@ariakit/solid-components@0.1.7`

## 0.2.6

- Updated dependencies: `@ariakit/solid-components@0.1.6`

## 0.2.5

- Updated dependencies: `@ariakit/solid-components@0.1.5`

## 0.2.4

- Fixed [`Group`](https://ariakit.com/reference/group) to ignore its internal [`GroupLabel`](https://ariakit.com/reference/group-label) reference when `aria-label` is passed.
- Updated dependencies: `@ariakit/solid-components@0.1.4`

## 0.2.3

- Updated [`VisuallyHidden`](https://ariakit.com/reference/visually-hidden) to hide content with the modern `clip-path: inset(50%)` technique instead of the deprecated `clip` property. The same technique now applies to the other elements Ariakit hides visually, such as the [`Select`](https://ariakit.com/reference/select) value mirror and the [`Dialog`](https://ariakit.com/reference/dialog) dismiss button.
- Updated dependencies: `@ariakit/solid-components@0.1.3`

## 0.2.2

- Fixed runtime `process.env.NODE_ENV` checks in published package output, including test-only behavior and development warnings.
- Updated dependencies: `@ariakit/solid-components@0.1.2`

## 0.2.1

- Release artifacts now include npm trusted publishing provenance.
- Updated dependencies: `@ariakit/solid-components@0.1.1`

## 0.2.0

### Removed CommonJS builds

**BREAKING** if your code loads `@ariakit/solid` with CommonJS `require()`.

`@ariakit/solid` now publishes ESM-only exports.

Before:

```js
const Ariakit = require("@ariakit/solid");
```

After:

```js
import * as Ariakit from "@ariakit/solid";
```

### Other updates

- Updated dependencies: `@ariakit/solid-components@0.1.0`

## 0.1.6

- Updated dependencies: `@ariakit/solid-core@0.1.6`

## 0.1.5

- Updated dependencies: `@ariakit/solid-core@0.1.5`

## 0.1.4

- Updated dependencies: `@ariakit/solid-core@0.1.4`

## 0.1.3

- Updated packages to target ES2018 (previously ES2017).
- Updated dependencies: `@ariakit/solid-core@0.1.3`

## 0.1.2

- Updated dependencies: `@ariakit/solid-core@0.1.2`

## 0.1.1

- Updated dependencies: `@ariakit/solid-core@0.1.1`

## 0.1.0

- Initial release.
- Updated dependencies: `@ariakit/solid-core@0.1.0`
