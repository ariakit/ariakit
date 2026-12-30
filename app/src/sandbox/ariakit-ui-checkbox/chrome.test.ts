import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  getBackgroundContrast,
  getEdgeContrast,
} from "#app/test-utils/browser/contrast.ts";

// The scale of the check of a card. An unchecked card whose check hides its box
// scales the check to 0.
function getCheckScale(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;
  const check = input.closest("label")?.querySelector(".ui-choice-card-check");
  return check ? getComputedStyle(check).scale : null;
}

// The top border color and the edge color of the check of a card.
function getCheckEdges(checkbox: Locator) {
  const input = checkbox.element() as HTMLInputElement;
  const check = input.closest("label")?.querySelector(".ui-choice-card-check");
  if (!check) return null;
  const style = getComputedStyle(check);
  return {
    border: style.borderTopColor,
    edge: style.getPropertyValue("--ak-edge").trim(),
  };
}

test(
  "shows the pointer on enabled inputs and rows only",
  examples("Default", "Checkbox field", "Disabled field"),
  async () => {
    const bare = page
      .getByRole("article", { name: "Default" })
      .getByRole("checkbox", { name: "Select row" });
    await expect.element(bare).toHaveStyle("cursor: pointer");
    const field = page.getByRole("article", { name: "Checkbox field" });
    await expect
      .element(field.getByRole("checkbox", { name: "Remember me" }))
      .toHaveStyle("cursor: pointer");
    await expect
      .element(field.getByText("Remember me"))
      .toHaveStyle("cursor: pointer");
    const disabled = page.getByRole("article", { name: "Disabled field" });
    await expect
      .element(disabled.getByRole("checkbox", { name: "Beta program" }))
      .toHaveStyle("cursor: not-allowed");
    await expect
      .element(disabled.getByText("Beta program"))
      .toHaveStyle("cursor: not-allowed");
  },
);

test(
  "lets a plain cursor utility replace the pointer",
  examples("Custom cursor"),
  async () => {
    const example = page.getByRole("article");
    await expect
      .element(example.getByRole("checkbox", { name: "Arrow box" }))
      .toHaveStyle("cursor: default");
    await expect
      .element(example.getByText("Arrow row"))
      .toHaveStyle("cursor: default");
    await expect
      .element(example.getByRole("checkbox", { name: "Arrow row" }))
      .toHaveStyle("cursor: default");
  },
);

test(
  "select all reflects and toggles its children",
  examples("Select all"),
  async () => {
    const box = page.getByRole("article");
    const parent = box.getByRole("checkbox", { name: "All features" });
    const children = box.getByRole("group", { name: "Features" });
    const alerts = children.getByRole("checkbox", { name: "Alerts" });
    const analytics = children.getByRole("checkbox", { name: "Analytics" });

    await expect.element(parent).toHaveAttribute("aria-checked", "mixed");
    await expect.element(alerts).toBeChecked();
    // The parent names the children it controls.
    const controls = parent.element().getAttribute("aria-controls");
    const childIds = children
      .getByRole("checkbox")
      .elements()
      .map((node) => node.id);
    expect(controls?.split(" ")).toEqual(childIds);

    await parent.click();
    await expect.element(parent).toBeChecked();
    for (const child of children.getByRole("checkbox").all()) {
      await expect.element(child).toBeChecked();
    }

    await parent.click();
    await expect.element(parent).not.toBeChecked();
    for (const child of children.getByRole("checkbox").all()) {
      await expect.element(child).not.toBeChecked();
    }

    await analytics.click();
    await expect.element(analytics).toBeChecked();
    await expect.element(parent).toHaveAttribute("aria-checked", "mixed");
  },
);

test(
  "names the cards of a grid by the group around it",
  examples("Card grid"),
  async () => {
    const box = page.getByRole("article");
    // The grid only lays out the cards, so the fieldset is the only group.
    await expect.element(box.getByRole("group")).toHaveLength(1);
    const group = box.getByRole("group", { name: "Features" });
    await expect.element(group.getByRole("checkbox")).toHaveLength(4);
    await expect.element(box.getByText("1 of 4 selected")).toBeVisible();
    // The input is visually hidden, so a user clicks the card around it.
    await group.getByText("Alerts").click();
    await expect
      .element(group.getByRole("checkbox", { name: "Alerts" }))
      .toBeChecked();
    await expect.element(box.getByText("2 of 4 selected")).toBeVisible();
  },
);

test("passes a role from the app on to a card grid", async () => {
  const grid = page.getByRole("group", { name: "Caller role" });
  await expect.element(grid.getByRole("checkbox")).toHaveLength(2);
});

test(
  "names a checkbox group by its legend",
  examples("Labeled group"),
  async () => {
    const box = page.getByRole("article");
    await expect
      .element(box.getByRole("group", { name: "Email me about" }))
      .toHaveAccessibleDescription("We send at most one email a day.");
    const group = box.getByRole("group", { name: "Email me about" });
    await expect.element(group.getByRole("checkbox")).toHaveLength(3);
    await expect
      .element(group.getByRole("checkbox", { name: "Comments" }))
      .toBeChecked();
    await group.getByText("Mentions").click();
    await expect
      .element(group.getByRole("checkbox", { name: "Mentions" }))
      .toBeChecked();
  },
);

test("disables every checkbox in a disabled group", async () => {
  const group = page.getByRole("group", { name: "Beta features" });
  const summaries = group.getByRole("checkbox", { name: "AI summaries" });
  const themes = group.getByRole("checkbox", { name: "Custom themes" });
  await expect.element(summaries).toBeDisabled();
  await expect.element(themes).toBeDisabled();
  await expect.element(summaries).toBeChecked();
  // Playwright waits for content in a disabled fieldset to become enabled, so
  // hover checks that the row receives the pointer, and force skips the wait.
  // The click toggles an enabled box before it resolves, so the box below would
  // already be checked if the click reached it.
  const row = group.getByText("Custom themes");
  await row.hover();
  await row.click({ force: true });
  await expect.element(themes).not.toBeChecked();
});

// A checked box keeps the brand fill, which matches a brand surface, so its
// neutral edge keeps the 3:1 boundary that WCAG 1.4.11 asks for the state of a
// control.
// https://github.com/ariakit/ariakit/issues/8080
test(
  "keeps the brand fill of a checked box and its edge at 3:1 on a brand layer",
  examples("Fields on a brand layer", "Bordered fields on a brand layer"),
  async () => {
    for (const colorScheme of ["light", "dark"] as const) {
      await commands.emulateMedia({ colorScheme });
      for (const example of [
        "Fields on a brand layer",
        "Bordered fields on a brand layer",
      ]) {
        const message = `${example} in ${colorScheme}`;
        const checkbox = page
          .getByRole("article", { name: example })
          .getByRole("checkbox", { name: "Email me" });
        await expect.element(checkbox).toBeChecked();
        await expect
          .poll(() => getEdgeContrast(checkbox), { message })
          .toBeGreaterThanOrEqual(3);
        expect(getBackgroundContrast(checkbox), message).toBeCloseTo(1, 1);
      }
    }
  },
);

// Hover moves the checked fill toward a dark surface, so the edge keeps the 3:1
// boundary there.
test(
  "keeps the edge of a hovered checked box at 3:1 on a dark surface",
  examples("Default"),
  async () => {
    await commands.emulateMedia({ colorScheme: "dark" });
    const checkbox = page
      .getByRole("article")
      .getByRole("checkbox", { name: "Select row" });
    await expect.element(checkbox).toBeChecked();
    const fill = getBackgroundContrast(checkbox);
    await hoverOver(checkbox);
    // The hover offset applies without a transition, so the fill has moved.
    expect(getBackgroundContrast(checkbox)).toBeLessThan(fill);
    expect(getEdgeContrast(checkbox)).toBeGreaterThanOrEqual(3);
  },
);

test(
  "keeps the empty box of a floating check whose style recipe asks for it",
  examples("Floating checks with empty boxes", "Floating check"),
  async () => {
    const kept = page.getByRole("article", {
      name: "Floating checks with empty boxes",
    });
    const alerts = kept.getByRole("checkbox", { name: "Alerts" });
    await expect.element(alerts).not.toBeChecked();
    expect(getCheckScale(alerts)).toBe("none");
    // The empty box draws its own edge, like a box in the row, not the color
    // around the card, which would leave it with no visible edge.
    for (const colorScheme of ["light", "dark"] as const) {
      await commands.emulateMedia({ colorScheme });
      const colors = getCheckEdges(alerts);
      expect(colors, colorScheme).not.toBeNull();
      expect(colors?.border, colorScheme).toBe(colors?.edge);
    }
    // Without $off from the style recipe, a floating check hides its box.
    const hidden = page.getByRole("article", { name: "Floating check" });
    await expect
      .element(hidden.getByRole("checkbox", { name: "Alerts" }))
      .not.toBeChecked();
    expect(
      getCheckScale(hidden.getByRole("checkbox", { name: "Alerts" })),
    ).toBe("0");
  },
);

test(
  "names a field by its label and describes it by its description",
  examples("Field with description"),
  async () => {
    const box = page.getByRole("article");
    const checkbox = box.getByRole("checkbox");
    await expect.element(checkbox).toHaveAccessibleName("Product updates");
    await expect
      .element(checkbox)
      .toHaveAccessibleDescription("New features and changes to the API");
    // The label points at the input, so the name doesn't depend on the label
    // wrapping it.
    expect(checkbox.element().closest("label")).toHaveAttribute(
      "for",
      checkbox.element().id,
    );
    // The description is still part of the row, so clicking it toggles the box.
    await box.getByText("New features and changes to the API").click();
    await expect.element(checkbox).not.toBeChecked();
  },
);

test(
  "describes a field by its own description id, then by the app hint",
  examples("Field with app ids"),
  async () => {
    const checkbox = page.getByRole("article").getByRole("checkbox");
    await expect.element(checkbox).toHaveAccessibleName("Usage reports");
    await expect
      .element(checkbox)
      .toHaveAccessibleDescription(
        "Anonymous crash and usage data You can change this later in settings",
      );
  },
);

test(
  "leaves a field without a description undescribed",
  examples("Checkbox field"),
  async () => {
    const checkbox = page.getByRole("article").getByRole("checkbox");
    await expect.element(checkbox).toHaveAccessibleName("Remember me");
    await expect.element(checkbox).not.toHaveAttribute("aria-describedby");
  },
);

test(
  "names a card by its label and describes it by its description",
  examples("Card with description"),
  async () => {
    const box = page.getByRole("article");
    const checkbox = box.getByRole("checkbox");
    await expect.element(checkbox).toHaveAccessibleName("Analytics");
    await expect
      .element(checkbox)
      .toHaveAccessibleDescription(
        "Usage, retention and funnel reports, refreshed every hour",
      );
    await box
      .getByText("Usage, retention and funnel reports, refreshed every hour")
      .click();
    await expect.element(checkbox).not.toBeChecked();
  },
);

test(
  "sets the switch role from the switch mark on each component",
  examples("Switch mark", "Switch mark sizes", "Switch cards"),
  async () => {
    const fields = page.getByRole("article", { name: "Switch mark" });
    await expect
      .element(fields.getByRole("switch", { name: "Off" }))
      .not.toBeChecked();
    await expect
      .element(fields.getByRole("switch", { name: "On" }))
      .toBeChecked();
    const bare = page.getByRole("article", { name: "Switch mark sizes" });
    await expect
      .element(bare.getByRole("switch", { name: "md" }))
      .not.toBeChecked();
    const cards = page.getByRole("article", { name: "Switch cards" });
    await expect
      .element(cards.getByRole("switch", { name: "On" }))
      .toBeChecked();
    await expect
      .element(cards.getByRole("switch", { name: "Off" }))
      .not.toBeChecked();
  },
);

test(
  "keeps a role that the app gives to a switch mark",
  examples("Switch mark", "Switch cards"),
  async () => {
    const fields = page.getByRole("article", { name: "Switch mark" });
    await expect
      .element(fields.getByRole("checkbox", { name: "Mixed" }))
      .toBePartiallyChecked();
    await expect
      .element(fields.getByRole("switch", { name: "Mixed" }))
      .not.toBeInTheDocument();
    const cards = page.getByRole("article", { name: "Switch cards" });
    await expect
      .element(cards.getByRole("checkbox", { name: "Checkbox role" }))
      .not.toBeChecked();
    await expect
      .element(cards.getByRole("switch", { name: "Checkbox role" }))
      .not.toBeInTheDocument();
  },
);

test(
  "keeps the switch role when the app passes an undefined role",
  examples("Switch mark", "Switch cards"),
  async () => {
    const fields = page.getByRole("article", { name: "Switch mark" });
    await expect
      .element(fields.getByRole("switch", { name: "Optional role" }))
      .not.toBeChecked();
    const cards = page.getByRole("article", { name: "Switch cards" });
    await expect
      .element(cards.getByRole("switch", { name: "Optional props" }))
      .not.toBeChecked();
  },
);

test(
  "keeps the checkbox role for the other marks",
  examples("Checkbox field", "Checkbox card"),
  async () => {
    await expect
      .element(
        page
          .getByRole("article", { name: "Checkbox field" })
          .getByRole("checkbox"),
      )
      .toBeInTheDocument();
    await expect
      .element(
        page
          .getByRole("article", { name: "Checkbox card" })
          .getByRole("checkbox"),
      )
      .toBeInTheDocument();
  },
);

test(
  "keeps the ids that the app gives to the fields",
  examples("Select all"),
  () => {
    const box = page.getByRole("article");
    const children = box
      .getByRole("group", { name: "Features" })
      .getByRole("checkbox")
      .elements();
    // The parent references its children by the ids that the app passes to
    // them.
    const controls = box
      .getByRole("checkbox", { name: "All features" })
      .element()
      .getAttribute("aria-controls");
    expect(controls?.split(" ")).toEqual(children.map((child) => child.id));
    for (const child of children) {
      expect(child.closest("label")).toHaveAttribute("for", child.id);
    }
  },
);
