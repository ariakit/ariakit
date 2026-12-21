import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6334
test("cells compute their position from row-level aria-posinset", async () => {
  await expect
    .element(page.getByRole("grid", { name: "Inbox" }))
    .toBeInTheDocument();

  for (const position of [21, 22, 23, 24]) {
    await expect
      .element(page.getByRole("gridcell", { name: `Cell ${position}` }))
      .toHaveAttribute("aria-posinset", `${position}`);
    await expect
      .element(page.getByRole("gridcell", { name: `Cell ${position}` }))
      .toHaveAttribute("aria-setsize", "100");
  }
});
