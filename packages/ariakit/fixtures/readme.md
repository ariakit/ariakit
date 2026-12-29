# Fixtures of the Ariakit CLI

## `source`

The UI components of two small versions, written as the ones in `packages/ariakit-ui/src`. From `2026-12-01` to `2026-12-15`:

- `badge` and `note` are gone. The names of `badge` have a hint in `gone`.
- `button-group`, `card-title`, `message`, and `select` are new, and `CardTitle` moved from `card` to `card-title`.
- `button`, `control`, `input`, and `tip` have other lines. The element of `input` is a `div`, and no longer a `label`.

## `versions`

The same two versions in the format of a real one, as `src/protocol.ts` describes it. A file of a version never changes in a real release, but these can change with the tests. `src/test-utils/fixtures.test.ts` says what does not fit.

`model.json` comes from `source`. After a change there, run `pnpm test cli-model.test.ts --update`, and write the new hash of the file into `models` of `manifest.json`. The test of the fixtures prints it.

## `composed.txt`

What the program makes of the first version for some lists of components. It makes a change of the code that people get easy to see in a review. To update it, run `pnpm test compose.test.ts --update`.

## `projects`

New projects of December 2026 from these commands. Tests copy them into a temporary folder and install the packages there.

- `vite`: `create-vite` with the template `react-ts`.
- `next`: `create-next-app`.
- `react-router`: `create-react-router`.
- `tanstack-start`: `create` of `@tanstack/cli`, with React.
- `astro`: `astro add react tailwind` in a project with only Astro, a `tsconfig.json`, and a page.

These things differ from what the commands write:

- The Next.js and React Router projects have TypeScript 6.
- The Vite project has the `lib` ES2022, as new React Router and TanStack Start projects have. Our files need at least this `lib`.
- The Vite project has Tailwind CSS, set up as its guide says. A new one does not have it.
- The TanStack Start project has no devtools.
- The pages have only a heading, with no images. The Next.js and React Router projects load no fonts from Google, so a build needs no network.
