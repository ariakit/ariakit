import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/pull/6832
test("keeps a single tab stop per composite once hydrated", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("option", { name: "Starred" }))
    .toHaveFocus();

  // The containerless store never gets a composite element, so its items must
  // keep roving tabindex and skip straight to the next widget.
  await userEvent.tab();
  await expect
    .element(page.getByRole("listbox", { name: "Virtual focus" }))
    .toHaveFocus();

  // Virtual focus options are never tab stops, so each composite element is the
  // only stop until the roving item at the end.
  await userEvent.tab();
  await expect
    .element(page.getByRole("listbox", { name: "Seeded" }))
    .toHaveFocus();

  await userEvent.tab();
  await expect
    .element(page.getByRole("option", { name: "Spam" }))
    .toHaveFocus();
});
