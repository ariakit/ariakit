import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

test("keeps typeahead characters scoped to each composite instance", async () => {
  await userEvent.tab();

  // Keep the first composite's "ap" buffer alive so the old global buffer would
  // leak into the second composite during the "b" keydown below.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  try {
    await expect
      .element(page.getByRole("button", { name: "Alpha" }))
      .toHaveFocus();

    await userEvent.keyboard("a");
    await expect
      .element(page.getByRole("button", { name: "Alpine" }))
      .toHaveFocus();

    await userEvent.keyboard("p");
    await expect
      .element(page.getByRole("button", { name: "Apricot" }))
      .toHaveFocus();

    // Cherry must not start with "b", otherwise same-initial looping would
    // reset a leaked buffer and hide the regression.
    page.getByRole("button", { name: "Cherry" }).element().focus();
    await expect
      .element(page.getByRole("button", { name: "Cherry" }))
      .toHaveFocus();

    await userEvent.keyboard("b");
    await expect
      .element(page.getByRole("button", { name: "Banana" }))
      .toHaveFocus();
  } finally {
    vi.useRealTimers();
  }
});
