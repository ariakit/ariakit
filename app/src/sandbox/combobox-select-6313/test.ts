import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6313
test("keeps hoisted and provider select values in sync after init", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Favorite fruit" }))
    .toMatchTextContent("Banana");
  await expect.element(page.getByRole("status")).toMatchTextContent("Banana");
});
