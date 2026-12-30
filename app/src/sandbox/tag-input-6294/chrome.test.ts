import { expect, test } from "vitest";
import { cdp, page } from "vitest/browser";

test("does not split IME composition text into tags", async () => {
  const input = page.getByRole("textbox", { name: "New tag" });
  input.element().focus();

  for (const text of ["n", "ni", "ni h", "ni ha", "ni hao"]) {
    await cdp().send("Input.imeSetComposition", {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    });
  }
  await cdp().send("Input.insertText", { text: "你好" });

  await expect
    .element(page.getByRole("option", { name: "ni" }))
    .not.toBeInTheDocument();
  await expect.element(input).toHaveValue("你好");
});
