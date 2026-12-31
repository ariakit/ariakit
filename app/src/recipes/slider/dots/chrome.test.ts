import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("names each step on the screen and for screen readers", async () => {
  const slider = page.getByRole("slider", { name: "Effort" });
  await expect.element(slider).toHaveAttribute("aria-valuetext", "High");
  await expect
    .element(slider)
    .toHaveAccessibleDescription(
      "A higher effort takes longer and finds more.",
    );
  slider.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "Extra high");
  await expect.element(page.getByText("Extra high")).toBeVisible();
});
