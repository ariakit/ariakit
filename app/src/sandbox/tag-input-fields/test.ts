import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { redo, setChecked, undo } from "#app/test-utils/browser.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

// Reproduces https://github.com/ariakit/ariakit/issues/6333
test("splits string delimiters with regex metacharacters literally", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Dot tags" }),
    "one.two.",
  );
  await expect
    .element(page.getByText("Dot tags values: one, two"))
    .toBeVisible();
});

test("does not throw on string delimiters that are invalid regex patterns", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Plus tags" }),
    "one+two+",
  );
  await expect
    .element(page.getByText("Plus tags values: one, two"))
    .toBeVisible();
});

test("does not freeze on string delimiters that match empty regexes", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Pipe tags" }),
    "one|two|",
  );
  await expect
    .element(page.getByText("Pipe tags values: one, two"))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8904
testClipboard(
  "keeps typing separate after a duplicate paste even when store IDs match",
  async ({ clipboard }) => {
    await clipboard.writeText("one+two");
    const first = page.getByRole("textbox", { name: "Dot tags" });
    const second = page.getByRole("textbox", { name: "Plus tags" });
    await second.click();
    await userEvent.paste();
    await expect
      .element(page.getByText("Plus tags values: one, two"))
      .toBeVisible();

    await first.click();
    await userEvent.keyboard("abc");
    await second.click();
    await userEvent.paste();
    await userEvent.keyboard("def");
    await expect.element(second).toHaveValue("def");
    await undo();
    await expect.element(second).toHaveValue("");
    await expect.element(first).toHaveValue("abc");
    await redo();
    await expect.element(second).toHaveValue("def");
    await expect.element(first).toHaveValue("abc");
  },
);

// https://github.com/ariakit/ariakit/issues/8904
testClipboard(
  "keeps typing separate when a tag input switches stores",
  async ({ clipboard }) => {
    await clipboard.writeText("one two");
    const input = page.getByRole("textbox", { name: "Draft tags" });
    const firstDraft = page.getByText("First draft: abc");
    await input.click();
    await userEvent.keyboard("abc");
    await page.getByRole("button", { name: "Switch draft" }).click();
    await expect.element(input).toHaveValue("");
    await input.click();
    await userEvent.paste();
    await userEvent.keyboard("def");
    await expect.element(input).toHaveValue("def");
    await undo();
    await expect.element(input).toHaveValue("");
    await expect.element(firstDraft).toBeVisible();
    await redo();
    await expect.element(input).toHaveValue("def");
    await expect.element(firstDraft).toBeVisible();
  },
);

// https://github.com/ariakit/ariakit/issues/8904
test("restores the draft when setValues clears the input", async () => {
  const input = page.getByRole("textbox", { name: "Controlled tags" });
  await userEvent.type(input, "abc ");
  await expect.element(page.getByText("Controlled tags: abc")).toBeVisible();
  await expect.element(input).toHaveValue("");
  await undo();
  await expect.element(page.getByText("Controlled tags: none")).toBeVisible();
  await expect.element(input).toHaveValue("abc");
  await undo();
  await expect.element(input).toHaveValue("");
  // On PCs both Ctrl+Y and Ctrl+Shift+Z redo an edit.
  if (navigator.platform.startsWith("Mac")) {
    await redo();
  } else {
    await userEvent.keyboard("{Control>}y{/Control}");
  }
  await expect.element(input).toHaveValue("abc ");
  await redo();
  await expect.element(page.getByText("Controlled tags: abc")).toBeVisible();
  await expect.element(input).toHaveValue("");
});

// https://github.com/ariakit/ariakit/issues/8904
test("keeps trailing text when setValues clears an unchanged draft", async () => {
  const input = page.getByRole("textbox", { name: "Controlled tags" });
  await userEvent.type(input, "def");
  await setChecked(
    page.getByRole("checkbox", { name: "Update draft while typing" }),
    false,
  );
  // Replace the draft in one insertText event with the caret at the end.
  await input.fill("abc def");
  await expect.element(page.getByText("Controlled tags: abc")).toBeVisible();
  await expect.element(input).toHaveValue("def");
  await undo();
  await expect.element(page.getByText("Controlled tags: none")).toBeVisible();
  await expect.element(input).toHaveValue("def");
});
