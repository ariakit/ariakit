import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("scrolls with the keyboard under the name of the heading", async () => {
  const area = page.getByRole("group", { name: "Activity" });
  await expect.element(area).toBeVisible();
  await userEvent.tab();
  await expect.element(area).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(area.getByText(/^The certificate was renewed/))
    .toBeInViewport({ ratio: 1 });
});
