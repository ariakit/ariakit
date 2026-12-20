import { expect, test } from "vitest";
import { page } from "vitest/browser";

// See https://github.com/ariakit/ariakit/issues/6585 This regression reproduces
// in React 18 development StrictMode.
test("does not leak duplicate tooltip portal containers in StrictMode", async () => {
  const portalContainersStatus = page.getByRole("status", {
    name: "Portal containers",
  });
  const tooltip = page.getByRole("tooltip", { name: "Tooltip content" });

  await expect
    .element(portalContainersStatus)
    .toHaveTextContent("Portal containers: 0");

  await page.getByRole("button", { name: "Hover target" }).hover();
  await expect.element(tooltip).toBeVisible();
  await expect
    .element(portalContainersStatus)
    .toHaveTextContent("Portal containers: 1");

  await page.getByRole("button", { name: "Unmount tooltip" }).click();
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect
    .element(portalContainersStatus)
    .toHaveTextContent("Portal containers: 0");
});
