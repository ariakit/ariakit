import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps unmountOnHide content mounted for numeric timeouts", async () => {
  const section = page.getByRole("region", { name: "Timed unmount" });
  const content = section.getByText("Timed unmount content");

  await expect.element(content).not.toBeInTheDocument();
  await expect.element(section).toHaveAttribute("data-animated-state", "1000");

  await section.getByRole("button", { name: "Toggle Timed unmount" }).click();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveAttribute("data-enter", "true");
  await expect.element(section).toHaveAttribute("data-animated-state", "1000");

  await section.getByRole("button", { name: "Toggle Timed unmount" }).click();
  await expect.element(content).toBeInTheDocument();
  await expect.element(content).toHaveAttribute("data-leave", "true");
  await expect.element(section).toHaveAttribute("data-mounted-state", "true");
  await expect.element(content).not.toBeInTheDocument();
  await expect.element(section).toHaveAttribute("data-mounted-state", "false");
});
