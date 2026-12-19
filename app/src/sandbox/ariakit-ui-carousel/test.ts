import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";

test(
  "gives a classic carousel the carousel and slide semantics",
  examples("Slides"),
  async () => {
    const region = page.getByRole("region", { name: "Projects" });
    await expect
      .element(region)
      .toHaveAttribute("aria-roledescription", "carousel");

    const first = region.getByRole("group", { name: "1 of 7" });
    await expect
      .element(first)
      .toHaveAttribute("aria-roledescription", "slide");
    await expect
      .element(region.getByRole("group", { name: "7 of 7" }))
      .toBeInTheDocument();
    await expect
      .element(region.getByRole("tablist", { name: "Slides" }))
      .toBeInTheDocument();
    await expect
      .element(region.getByRole("tab", { name: "Slide 1" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(region.getByRole("tab", { name: "Slide 1" }))
      .toHaveAttribute("aria-controls", first.element().id);
    await expect
      .element(region.getByRole("button", { name: "Previous slide" }))
      .toHaveAttribute("aria-disabled", "true");
    await expect
      .element(region.getByRole("button", { name: "Next slide" }))
      .toBeInTheDocument();
  },
);

test(
  "adds no carousel semantics to a row",
  examples("Filter row"),
  async () => {
    const box = page.getByRole("article");
    await expect
      .element(box.getByRole("toolbar", { name: "Filters" }))
      .toBeInTheDocument();
    await expect.element(box.getByRole("region")).not.toBeInTheDocument();
    await expect.element(box.getByRole("group")).not.toBeInTheDocument();
    await expect
      .element(
        box.getByRole("button", {
          name: "Scroll backward",
          includeHidden: true,
        }),
      )
      .toBeInTheDocument();
    await expect
      .element(
        box.getByRole("button", {
          name: "Scroll forward",
          includeHidden: true,
        }),
      )
      .toBeInTheDocument();
    // The buttons sit beside the toolbar, not in it.
    await expect
      .element(
        box
          .getByRole("toolbar", { name: "Filters" })
          .getByRole("button", { name: "Scroll forward" }),
      )
      .not.toBeInTheDocument();
  },
);
