import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("contributes to the button name while remaining visually hidden", async () => {
  await expect
    .element(page.getByRole("button", { name: "Undo" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByText("Undo"))
    .toHaveAttribute(
      "style",
      "border-width: 0px; clip-path: inset(50%); height: 1px; margin: -1px; overflow: hidden; padding: 0px; position: absolute; white-space: nowrap; width: 1px;",
    );
});
