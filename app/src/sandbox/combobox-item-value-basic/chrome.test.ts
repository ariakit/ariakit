import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const apple = page.getByRole("option", { name: "Apple" });

test("show highlighted text", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  expect(apple.element()?.innerHTML).toMatchInlineSnapshot(
    `"<span><span data-user-value="">A</span><span data-autocomplete-value="">pple</span></span>"`,
  );
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("combobox")).toHaveValue("Apple");
});

test("show repeated highlighted text", async () => {
  await userEvent.tab();
  await userEvent.keyboard("p");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  expect(apple.element()?.innerHTML).toMatchInlineSnapshot(
    `"<span><span data-autocomplete-value="">A</span><span data-user-value="">p</span><span data-user-value="">p</span><span data-autocomplete-value="">le</span></span>"`,
  );
});
