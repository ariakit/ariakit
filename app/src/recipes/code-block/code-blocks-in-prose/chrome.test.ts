import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("applies a package manager to every install block", async () => {
  const tabs = page.getByRole("tab", { name: "pnpm" });
  await expect.element(tabs).toHaveLength(2);
  await tabs.first().click();
  await expect
    .element(page.getByRole("tab", { name: "pnpm", selected: true }))
    .toHaveLength(2);
  const panels = page.getByRole("tabpanel").elements();
  expect(panels.map((panel) => panel.textContent)).toEqual([
    "pnpm add react react-dom",
    "pnpm add @ariakit/react",
  ]);
  // Each copy button names its command, as the page has two of them.
  await expect
    .element(
      page.getByRole("button", { name: "Copy pnpm add react react-dom" }),
    )
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Copy pnpm add @ariakit/react" }))
    .toBeInTheDocument();
});

test("names the copy buttons of the files with their titles", async () => {
  await expect
    .element(page.getByRole("button", { name: "Copy details.tsx" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Copy disclosure.css" }))
    .toBeInTheDocument();
});
