import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("filters one list and names each tab with its count", async () => {
  await expect
    .element(page.getByRole("tab", { name: "Open 3" }))
    .toHaveAttribute("aria-selected", "true");
  const open = page.getByRole("tabpanel", { name: "Open 3" });
  await expect.element(open.getByRole("listitem")).toHaveLength(3);
  await expect
    .element(open.getByText("Login button overlaps the logo"))
    .toBeVisible();

  await page.getByRole("tab", { name: "Closed 3" }).click();
  const closed = page.getByRole("tabpanel", { name: "Closed 3" });
  await expect.element(closed.getByRole("listitem")).toHaveLength(3);
  await expect
    .element(closed.getByText("Dates ignore the time zone"))
    .toBeVisible();
  await expect
    .element(closed.getByText("Login button overlaps the logo"))
    .toHaveLength(0);
});
