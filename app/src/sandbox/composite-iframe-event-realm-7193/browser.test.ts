import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7193
test("forwards the keyboard event built by the frame's own window", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Editor frame']"),
  );
  const events = page
    .getByRole("list", { name: "Item keyboard events" })
    .getByRole("listitem");
  await frame.getByRole("button", { name: "Bold" }).click();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent("KeyboardEvent, own window");
});

// https://github.com/ariakit/ariakit/issues/7193
//
// Moving the active item blurs the previous one, a separate path from the
// keyboard proxy above.
test("blurs the previous item with an event built by the frame's own window", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Editor frame']"),
  );
  const events = page
    .getByRole("list", { name: "Item blur events" })
    .getByRole("listitem");
  await frame.getByRole("button", { name: "Bold" }).click();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent("FocusEvent, own window");
});
