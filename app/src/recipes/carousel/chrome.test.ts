import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the carousel and its slides", async () => {
  const carousel = page.getByRole("region", { name: "Trips" });
  await expect
    .element(carousel)
    .toHaveAttribute("aria-roledescription", "carousel");
  await expect
    .element(carousel.getByRole("group", { name: "1 of 5" }))
    .toBeInTheDocument();
  await expect
    .element(carousel.getByRole("group", { name: "5 of 5" }))
    .toHaveAttribute("aria-roledescription", "slide");
  await expect.element(carousel.getByRole("tab")).toHaveLength(5);
  await expect
    .element(carousel.getByRole("tab", { name: "Slide 1" }))
    .toHaveAttribute("aria-selected", "true");
});
