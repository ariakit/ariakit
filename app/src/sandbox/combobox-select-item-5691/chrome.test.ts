import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/5691
test("ComboboxItem store item children reflects rendered text, not value", async () => {
  // The store items' children property should reflect the rendered text content
  // ("Apple", "Banana", "Cherry"), not the value prop ("apple", "banana",
  // "cherry").
  const list = page.getByRole("list", { name: "Store items" });
  const items = list.getByRole("listitem");
  await expect
    .poll(() =>
      items
        .elements()
        .map((element) => element.textContent?.trim().replace(/\s+/g, " ")),
    )
    .toEqual(["Apple", "Banana", "Cherry"]);
});
