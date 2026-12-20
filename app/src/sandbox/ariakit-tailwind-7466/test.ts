import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/7466
test("preserves the theme's default frame ring color", async () => {
  await expect
    .element(page.getByRole("button", { name: "Theme ring" }))
    .toHaveStyle("color: rgb(255, 0, 0)");
  await expect
    .poll(() =>
      getComputedStyle(
        page.getByRole("button", { name: "Theme ring" }).element(),
      ).getPropertyValue("box-shadow"),
    )
    .toMatch(/rgb\(0, 0, 255\) 0px 0px 0px 2px/);
});

// https://github.com/ariakit/ariakit/issues/7466
test("keeps a nested independent group separate", async () => {
  const week = page
    .getByRole("group", { name: "Nested independent" })
    .getByRole("button", { name: "Week" });
  await expect.element(week).toHaveStyle("margin-inline-start: 0px");
  await expect.element(week).toHaveStyle("margin-inline-end: 0px");
  await expect.element(week).not.toHaveStyle("border-radius: 0px");
  await expect
    .poll(() => getComputedStyle(week.element()).getPropertyValue("box-shadow"))
    .toMatch(/0px 0px 0px 2px/);
});

// https://github.com/ariakit/ariakit/issues/7466
test("joins items through @apply in separate custom classes", async () => {
  const group = page.getByRole("group", { name: "Applied" });
  const day = group.getByRole("button", { name: "Day" });
  const week = group.getByRole("button", { name: "Week" });
  await expect
    .element(page.getByRole("group", { name: "Applied" }))
    .toHaveClass("applied-group", { exact: true });
  await expect.element(day).toHaveClass("applied-item", { exact: true });
  await expect.element(week).toHaveStyle("margin-inline-start: -1px");
  await expect.element(week).toHaveStyle("margin-inline-end: -1px");
  await expect.element(week).toHaveStyle("border-radius: 0px");
  await week.hover();
  await expect.element(week).toHaveStyle("z-index: 1");
});

// https://github.com/ariakit/ariakit/issues/7466
test("keeps cover geometry, padding, and skipped siblings", async () => {
  const nested = page.getByRole("group", { name: "Nested cover" });
  await expect
    .element(nested.getByRole("button", { name: "Week" }).getByCss("span"))
    .toHaveStyle("border-radius: 0px");
  await expect
    .element(nested.getByRole("button", { name: "Day" }).getByCss("span"))
    .toHaveStyle("border-start-end-radius: 0px");
  const covered = page.getByRole("group", { name: "Cover" });
  const middle = covered.getByRole("button", { name: "Week" });
  await expect.element(middle).toHaveStyle("margin-inline-start: -1px");
  await expect.element(middle).toHaveStyle("margin-inline-end: -1px");
  await expect.element(middle).toHaveStyle("margin-block-start: -2px");
  await expect.element(middle).toHaveStyle("border-radius: 0px");
  await expect
    .element(covered.getByRole("button", { name: "Day" }))
    .toHaveStyle("margin-inline-start: -2px");
  await expect
    .element(covered.getByRole("button", { name: "Month" }))
    .toHaveStyle("margin-inline-end: -2px");
  const padded = page
    .getByRole("group", { name: "Padded" })
    .getByRole("button", { name: "Week" });
  await expect.element(padded).toHaveStyle("margin-inline-start: -1px");
  await expect.element(padded).not.toHaveStyle("border-radius: 0px");
  const spaced = page
    .getByRole("group", { name: "Auto gap" })
    .getByRole("button", { name: "Week" });
  await expect.element(spaced).toHaveStyle("margin-inline-start: 0px");
  await expect.element(spaced).not.toHaveStyle("border-radius: 0px");
  const hidden = page.getByRole("group", { name: "Hidden items" });
  await setChecked(
    page.getByRole("checkbox", { name: "Hide Day and Month" }),
    true,
  );
  await expect
    .element(hidden.getByRole("button", { name: "Day" }))
    .not.toBeInTheDocument();
  await expect
    .element(hidden.getByRole("button", { name: "Month" }))
    .not.toBeInTheDocument();
  await expect
    .element(hidden.getByRole("button", { name: "Week" }))
    .toHaveStyle("margin-inline-start: 0px");
  await expect
    .element(hidden.getByRole("button", { name: "Week" }))
    .toHaveStyle("margin-inline-end: 0px");
  await expect
    .element(hidden.getByRole("button", { name: "Week" }))
    .not.toHaveStyle("border-radius: 0px");
});

// https://github.com/ariakit/ariakit/issues/7466
test("preserves native Tailwind rings with programmatic focus", async () => {
  const group = page.getByRole("group", { name: "Focus priority" });
  await userEvent.tab();
  group.getByRole("button", { name: "Week" }).element().focus();
  await expect
    .poll(() =>
      getComputedStyle(
        group.getByRole("button", { name: "Week" }).element(),
      ).getPropertyValue("box-shadow"),
    )
    .toMatch(/rgb\(255, 0, 0\) 0px 0px 0px 2px/);
});

// https://github.com/ariakit/ariakit/issues/7466
test("preserves shadows, keyboard focus, and unbordered transparent layers", async () => {
  const item = page
    .getByRole("group", { name: "Shadow" })
    .getByRole("button", { name: "Week" });
  item.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  item.element().focus();
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveStyle("outline-style: solid");
  await expect.element(item).toHaveStyle("outline-width: 2px");
  await expect
    .poll(() => getComputedStyle(item.element()).getPropertyValue("box-shadow"))
    .toMatch(/rgb\(255, 0, 0\) 0px 6px 8px/);
  await expect
    .poll(() => getComputedStyle(item.element()).getPropertyValue("box-shadow"))
    .toMatch(/rgb\(0, 0, 255\) 0px 2px 2px.*inset/);
  const unbordered = page
    .getByRole("group", { name: "No edge" })
    .getByRole("button", { name: "Week" });
  await expect
    .poll(() =>
      getComputedStyle(unbordered.element()).getPropertyValue(
        "background-color",
      ),
    )
    .toMatch(/\/ 0\)$/);
  await expect.element(unbordered).toHaveStyle("box-shadow: none");
});
