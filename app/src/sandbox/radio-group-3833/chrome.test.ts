import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/3833
// Without name attributes, the browser treats all radio inputs as one group.
// This affects native browser behaviors like Tab navigation and form
// submission.
test("radios have unique name attributes per group", () => {
  const fruitsGroup = page.getByRole("radiogroup", { name: "Fruits" });
  const vegetablesGroup = page.getByRole("radiogroup", { name: "Vegetables" });

  const fruitsNames = fruitsGroup
    .getByRole("radio")
    .elements()
    .map((el) => (el as HTMLInputElement).name);
  const vegetablesNames = vegetablesGroup
    .getByRole("radio")
    .elements()
    .map((el) => (el as HTMLInputElement).name);

  const fruitsName = fruitsNames[0];
  const vegetablesName = vegetablesNames[0];

  expect(fruitsName).toBeTruthy();
  expect(vegetablesName).toBeTruthy();
  expect(fruitsNames.every((n) => n === fruitsName)).toBe(true);
  expect(vegetablesNames.every((n) => n === vegetablesName)).toBe(true);

  expect(fruitsName).not.toBe(vegetablesName);
});
