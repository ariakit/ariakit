import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6304
test("documented zero-argument Solid hooks return usable props", async () => {
  await expect
    .element(
      page.getByRole("link", { name: /Learn more\s+about the Solar System/ }),
    )
    .toBeVisible();
  await expect
    .element(page.getByRole("region", { name: "Focus trap region" }))
    .toBeVisible();
  await expect.element(page.getByText("Role rendered")).toBeVisible();
  await expect.element(page.getByText(/about the Solar System/)).toHaveStyle({
    position: "absolute",
  });
});
