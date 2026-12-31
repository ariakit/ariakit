import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("disables the slider and tells why", async () => {
  const slider = page.getByRole("slider", { name: "Storage" });
  await expect.element(slider).toBeDisabled();
  await expect
    .element(slider)
    .toHaveAccessibleDescription(
      "Ask the owner of the workspace to change the storage.",
    );
});
