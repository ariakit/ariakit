import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("exposes each tile as a named and described switch", async () => {
  const group = page.getByRole("group", { name: "Living room" });
  const lights = group.getByRole("switch", { name: "Lights" });
  await expect.element(lights).toBeChecked();
  await expect.element(lights).toHaveAccessibleDescription("80% bright");
  const heating = group.getByRole("switch", { name: "Heating" });
  await expect.element(heating).not.toBeChecked();
  await expect.element(heating).toHaveAccessibleDescription("Off");
});

test("turns a device on and off with a click on its tile", async () => {
  const blinds = page.getByRole("switch", { name: "Blinds" });
  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("2 on");
  await page.getByText("Blinds").click();
  await expect.element(blinds).toBeChecked();
  await expect.element(blinds).toHaveAccessibleDescription("Open");
  await expect.element(status).toHaveTextContent("3 on");
  await page.getByText("Blinds").click();
  await expect.element(blinds).not.toBeChecked();
});
