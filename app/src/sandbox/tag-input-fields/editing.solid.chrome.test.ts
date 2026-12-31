import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

const input = page.getByRole("textbox", { name: "Topics" });
const topics = page.getByRole("listbox", { name: "Topics" });

test("switching drafts rebinds the list, input and removal control", async () => {
  const first = topics.getByRole("option", { name: "News" });
  await expect
    .element(topics)
    .toHaveAttribute("aria-orientation", "horizontal");
  await expect.element(first).toHaveAttribute("aria-describedby");
  await first.getByText("News").click();
  await expect.element(first).toHaveFocus();
  await userEvent.keyboard("{Delete}");
  await first.getByText("Remove").click();
  await expect.element(first).toBeVisible();
  await page.getByRole("checkbox", { name: "Show removal controls" }).click();
  await expect.element(first).not.toHaveAttribute("aria-describedby");
  await page.getByRole("checkbox", { name: "Show removal controls" }).click();

  await input.fill("draft");
  const toggle = page.getByRole("button", { name: "Switch topics" });
  await toggle.click();
  await expect.element(input).toHaveValue("work");
  const second = topics.getByRole("option", { name: "Design" });
  await second.getByText("Remove").click();
  await expect.element(input).toHaveFocus();
  await expect.element(second).not.toBeInTheDocument();
  await toggle.click();
  await expect.element(first).toBeVisible();
  await expect.element(input).toHaveValue("draft");
});

testClipboard(
  "previews parsed tags without committing or deleting them",
  async ({ clipboard }) => {
    await input.fill("abc, def,");
    await expect
      .element(page.getByRole("status", { name: "Typed" }))
      .toHaveTextContent("abc / def");
    await expect.element(input).toHaveValue("abc, def,");
    await input.clear();
    await userEvent.keyboard("{Backspace}");
    await clipboard.writeText("two; three");
    await userEvent.paste();
    await expect
      .element(page.getByRole("status", { name: "Pasted" }))
      .toHaveTextContent("two / three");
    await expect.element(topics.getByRole("option")).toHaveLength(1);
    await expect
      .element(topics.getByRole("option", { name: "News" }))
      .toBeVisible();
  },
);

test("uses the first matching delimiter and handles zero-length matches", async () => {
  await page
    .getByRole("textbox", { name: "Space first" })
    .fill("one,two three");
  await expect
    .element(page.getByText("Space first values: one,two"))
    .toBeVisible();
  const letters = page.getByRole("textbox", { name: "Letters" });
  await letters.fill("abc");
  await expect.element(page.getByText("Letters values: a, b")).toBeVisible();
  await expect.element(letters).toHaveValue("c");
});
