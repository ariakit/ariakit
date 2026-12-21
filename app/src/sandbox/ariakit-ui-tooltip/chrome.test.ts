import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { tabInto } from "#app/test-utils/browser/ariakit-ui.ts";

// The tooltips held open in this sandbox mark every tooltip that already exists
// when they open as outside them, and Ariakit then ignores Escape on it. The
// live tooltip mounts on open to avoid the marks, and this test guards that it
// still closes on Escape.
// https://github.com/ariakit/ariakit/issues/7463
test("closes the live tooltip on Escape while others are held open", async () => {
  const anchor = page.getByRole("button", { name: "Publish" });
  // Tabs in from the previous stop. Focusing the anchor first, as tabTo does,
  // opens the tooltip and Shift+Tab closes it. The tooltip then stays visible
  // in its exit transition, so the visibility check below could pass before the
  // Tab opened it, and the late open would follow Escape.
  // https://github.com/ariakit/ariakit/issues/8109
  await tabInto(page.getByRole("article", { name: "Hover or focus" }));
  await expect.element(anchor).toHaveFocus();
  const tooltip = page.getByRole("tooltip", {
    name: "Publish to the public site",
  });
  await expect.element(tooltip).toBeVisible();
  // The tooltip renders in a portal, outside its box.
  await expect
    .element(
      page
        .getByRole("article", { name: "Hover or focus" })
        .getByRole("tooltip"),
    )
    .toHaveLength(0);
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
  // The held tooltips ignore Escape and stay open.
  await expect
    .element(page.getByRole("tooltip", { name: "Save changes" }))
    .toBeVisible();
});
