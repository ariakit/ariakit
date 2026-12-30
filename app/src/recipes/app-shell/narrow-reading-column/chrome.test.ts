import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { getAccessibilityNodes } from "#app/test-utils/browser/accessibility.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// Three bar steps are 10.5px at the default shell size. The body after the
// intro and the sidebar that starts beside it must round them the same way.
// https://github.com/ariakit/ariakit/issues/8179
describe("with room for the body sidebar", () => {
  beforeEach(() => page.viewport(1500, 800));

  test("starts the body and the sidebar on one line", async () => {
    const body = page.getByText(/^Most interfaces compete/);
    const label = page
      .getByRole("navigation", { name: "On this page" })
      .getByText("On this page");
    await expect.element(body).toBeVisible();
    await expect.element(label).toBeVisible();
    const bodyBox = getBox(body);
    const labelBox = getBox(label);
    expect(labelBox.y).toBe(bodyBox.y);
  });
});

// A band sits between two Prose columns, and the column after it continues the
// text. Its first heading must start a new part like one in the text.
test("spaces a heading after a band like a heading after a paragraph", async () => {
  const afterParagraph = getComputedStyle(
    page.getByRole("heading", { name: "Why calm matters" }).element(),
  ).marginTop;
  expect(afterParagraph).not.toBe("0px");
  for (const name of ["Contrast without noise", "Keep reading"]) {
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByRole("heading", { name }).element(),
        ).getPropertyValue("margin-top"),
      )
      .toBe(afterParagraph);
  }
});

// A pull quote repeats words from the article. Its aside stays out of the
// landmark list because it is inside the article.
test("keeps the pull quote out of the landmarks", async () => {
  const sentence = "Calm does not mean empty.";
  await expect
    .element(page.getByText(sentence, { exact: false }))
    .toHaveLength(2);
  await expect.poll(getAccessibilityNodes).toContainEqual(
    expect.objectContaining({
      name: "Designing calm interfaces for long reads",
    }),
  );
  const roles = (await getAccessibilityNodes()).map((node) => node.role);
  expect(roles).toContain("article");
  expect(roles).not.toContain("complementary");
});
