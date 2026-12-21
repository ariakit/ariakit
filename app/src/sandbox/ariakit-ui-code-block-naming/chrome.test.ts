import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the code with a title that has an id of its own", async () => {
  await expect
    .element(page.getByRole("region", { name: "config.ts" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Copy config.ts" }))
    .toBeInTheDocument();
});

test("doesn't name the code with another element as the title", async () => {
  // Only the block with a title part is a region.
  await expect.element(page.getByRole("region")).toHaveLength(1);
  await expect
    .element(page.getByRole("region", { name: "store.json" }))
    .not.toBeInTheDocument();
  for (const element of document.querySelectorAll("[aria-labelledby]")) {
    const ids = element.getAttribute("aria-labelledby")?.split(" ") ?? [];
    for (const id of ids) {
      expect(document.getElementById(id)).toBeInTheDocument();
    }
  }
  await expect
    .element(page.getByRole("button", { name: "Copy store.json" }))
    .toBeInTheDocument();
});

test("names a wrapped file tab panel, not its code, which has no role", async () => {
  const panel = page.getByRole("tabpanel", { name: "notes.md" });
  await expect.element(panel).toBeInTheDocument();
  // A name on an element without a role would be ignored.
  const code = panel.getByCss("pre");
  await expect.element(code).not.toHaveAttribute("role");
  await expect.element(code).not.toHaveAttribute("aria-labelledby");
  await expect.element(code).not.toHaveAttribute("aria-label");
});
