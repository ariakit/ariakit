# Fixtures of the Ariakit CLI

## `versions`

Two small versions in the format of a real one, as `src/protocol.ts` describes it. A file of a version never changes in a real release, but these can change with the tests. `src/test-utils/fixtures.test.ts` says what does not fit.

From `2026-12-01` to `2026-12-15`:

- `components/button-group.tsx` is new, and `ButtonGroup` moved there from `components/button.tsx`.
- `components/edge.ts` is gone. Its name `edge` has a hint in `gone`.
- `components/button.tsx`, `examples/dialog/side-sheet.tsx`, and `styles/ui.css` have other lines.

## `projects`

New projects of December 2026 from these commands. Tests copy them into a temporary folder and install the packages there.

- `vite`: `create-vite` with the template `react-ts`.
- `next`: `create-next-app`.
- `react-router`: `create-react-router`.
- `tanstack-start`: `create` of `@tanstack/cli`, with React.
- `astro`: `astro add react tailwind` in a project with only Astro, a `tsconfig.json`, and a page.

These things differ from what the commands write:

- The Vite project has TypeScript 6 and the `lib` ES2022, which new Vite projects had at the end of 2025. Our files need at least this `lib`. The Next.js project has TypeScript 5, as its template does. So our files are checked with both versions, and with an older `lib`.
- The Vite project has Tailwind CSS, set up as its guide says. A new one does not have it.
- The Astro project has TypeScript in its `package.json`. A new one does not have it.
- The TanStack Start project has no devtools.
- The pages have only a heading, with no images. The Next.js and React Router projects load no fonts from Google, so a build needs no network.
