import { expect, test } from "vitest";
import { page } from "vitest/browser";

function activeFieldName() {
  return document.activeElement?.getAttribute("name") ?? null;
}

// https://github.com/ariakit/ariakit/issues/6219
// https://github.com/ariakit/ariakit/issues/6293
test("FormPush focuses the field it creates after an existing item", async () => {
  await page.getByRole("button", { name: "Add tag" }).click();
  // The sibling array `tags2` shares the `tags` prefix.
  await expect.poll(activeFieldName).toBe("tags.2");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Focused field: tags.2");
});

test("FormPush keeps auto-focusing fields in an initially empty array", async () => {
  await page.getByRole("button", { name: "Add email" }).click();
  await expect.poll(activeFieldName).toBe("emails.0");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Focused field: emails.0");

  await page.getByRole("button", { name: "Add email" }).click();
  await expect.poll(activeFieldName).toBe("emails.1");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Focused field: emails.1");
});

// https://github.com/ariakit/ariakit/issues/6219
test("FormRemove keeps focus within the target array, not a sibling sharing the name prefix", async () => {
  // Removing from `tags` must move focus to another `tags` field and never leak
  // into the `tags2` sibling, whose name shares the `tags` prefix.
  await page.getByRole("button", { name: "Remove tags.0" }).click();
  await expect.poll(activeFieldName).toBe("tags.1");
});

test("FormPush keeps focus within an array whose name has regex metacharacters", async () => {
  // The `c++` array name contains regex metacharacters. Building the auto-focus
  // matcher must not throw, and focus must stay within the array.
  await page.getByRole("button", { name: "Add version" }).click();
  await expect.poll(activeFieldName).toMatch(/^c\+\+\./);
});

test("FormRemove moves focus to the next field when the array name has regex metacharacters", async () => {
  // Removing the first `c++` item must move focus to the next field (`c++.1`)
  // without throwing on the metacharacter name.
  await page.getByRole("button", { name: "Remove c++.0" }).click();
  await expect.poll(activeFieldName).toBe("c++.1");
});

test("removing the last version returns focus to the add button", async () => {
  const add = page.getByRole("button", { name: "Add version" });
  await expect.element(add).toHaveAttribute("type", "button");
  await page.getByRole("button", { name: "Remove c++.0" }).click();
  await page.getByRole("button", { name: "Remove c++.1" }).click();
  await expect.element(add).toHaveFocus();
  const versions = page.getByRole("group", { name: "C++ versions" });
  await expect.element(versions.getByRole("textbox")).toHaveLength(0);
});
