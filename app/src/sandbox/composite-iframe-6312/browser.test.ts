import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6312
test("PageDown pages by the iframe's own scroller, not the outer page", async () => {
  // The composite lives inside a same-origin iframe whose own document is the
  // scroller (no in-frame overflow container).
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded list']"),
  );

  await frame.getByRole("button", { name: "Item 1" }).click();
  await expect
    .element(frame.getByRole("button", { name: "Item 1" }))
    .toHaveFocus();

  await userEvent.keyboard("{PageDown}");

  // With a 220px iframe viewport and 50px items, one page down lands on Item 7.
  // Before the fix, paging used the outer page's much taller viewport and
  // jumped far past it.
  await expect
    .element(frame.getByRole("button", { name: "Item 7" }))
    .toHaveFocus();
});
