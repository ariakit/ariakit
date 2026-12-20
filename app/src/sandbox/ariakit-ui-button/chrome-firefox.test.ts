import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

test(
  "hides a separator beside a hovered button when the gap is small",
  examples("Pipe separators"),
  async () => {
    const undo = page.getByRole("button", { name: "Undo" });
    const mark = undo.getByCss("+ *");
    await expect.element(mark).toHaveStyle("opacity: 1");
    await hoverOver(undo);
    await expect.element(mark).toHaveStyle("opacity: 0");
  },
);

test(
  "hides a rule from the separator prop beside a hovered button",
  examples("Separators from the separator prop"),
  async () => {
    const copy = page.getByRole("button", { name: "Copy" });
    const mark = copy.element().previousElementSibling;
    if (!(mark instanceof HTMLElement)) {
      throw new Error("Missing separator");
    }
    await expect.element(mark).toHaveAttribute("aria-hidden", "true");
    await expect.element(mark).toHaveStyle("opacity: 1");
    await hoverOver(copy);
    await expect.element(mark).toHaveStyle("opacity: 0");
  },
);

test(
  "keeps the separators beside a hovered button in a wide gap",
  examples("Separators in a wide gap"),
  async () => {
    const redo = page.getByRole("button", { name: "Redo" });
    const pipe = redo.element().previousElementSibling;
    if (!(pipe instanceof HTMLElement)) {
      throw new Error("Missing separator");
    }
    const slash = redo.getByCss("+ *");
    await hoverOver(redo);
    // A hiding mark would start its 200ms transition here. No state tracks a
    // mark that stays, so wait past the transition before the assertions.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect.element(pipe).toHaveStyle("opacity: 1");
    await expect.element(slash).toHaveStyle("opacity: 1");
    const transparent = "rgba(0, 0, 0, 0)";
    await expect
      .poll(() => getComputedStyle(pipe).getPropertyValue("border-right-color"))
      .not.toBe(transparent);
    await expect
      .poll(() =>
        getComputedStyle(slash.element()).getPropertyValue(
          "border-right-color",
        ),
      )
      .not.toBe(transparent);
  },
);
