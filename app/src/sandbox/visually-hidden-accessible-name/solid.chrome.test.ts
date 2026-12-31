import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the label clipped when switching style overrides", async () => {
  const undo = page.getByRole("button", { name: "Undo" });
  const label = undo.getByText("Undo");
  await undo.click();
  await expect.element(label).toHaveStyle({
    position: "fixed",
    clipPath: "inset(50%)",
  });
  await undo.click();
  await expect.element(label).toHaveStyle({
    position: "absolute",
    width: "2px",
    clipPath: "inset(50%)",
  });
});
