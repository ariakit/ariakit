import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8902
test("keeps the survey title when the first answer is entered", async () => {
  const title = page.getByRole("textbox", { name: "Survey title" });
  await title.fill("Survey");
  await page.getByRole("textbox", { name: "Answer 0" }).fill("Yes");
  await expect
    .element(page.getByText(/^Title:/))
    .toHaveTextContent("Title: Survey | Answer: Yes");
  await expect.element(title).toHaveValue("Survey");
});
