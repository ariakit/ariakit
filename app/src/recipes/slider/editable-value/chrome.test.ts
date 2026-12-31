import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("types an exact width and corrects one outside the limits", async () => {
  const input = page.getByRole("spinbutton", { name: "Width" });
  const slider = page.getByRole("slider", { name: "Width" });
  await input.fill("1200");
  await expect.element(slider).toHaveValue("1200");
  await input.fill("5000");
  await userEvent.tab();
  await expect.element(input).toHaveValue(1600);
  await expect.element(slider).toHaveValue("1600");
});

test("grows the input with its number", async () => {
  const input = page.getByRole("spinbutton", { name: "Width" });
  const getWidth = () => input.element().getBoundingClientRect().width;
  await expect.element(input).toHaveValue(960);
  const before = getWidth();
  await input.fill("1200");
  await expect.poll(getWidth).toBeGreaterThan(before);
});
