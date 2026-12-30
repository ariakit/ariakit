import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("puts plain text and numbers in a label", () => {
  const box = page.getByRole("article", { name: "Plain text children" });
  for (const text of ["Text", "0", "3 new", "Icon"]) {
    expect(box.getByText(text).element().parentElement).toHaveClass("ui-badge");
  }
});

// A badge is phrasing content, so the parser keeps it inside a paragraph, and a
// heading, which holds phrasing content only, can hold it.
test("renders a badge as phrasing content", async () => {
  const inText = page
    .getByRole("article", { name: "In running text" })
    .getByText("v0.2")
    .element().parentElement;
  await expect.element(inText).toHaveProperty("tagName", "SPAN");
  expect(inText?.parentElement?.tagName).toBe("P");

  const box = page.getByRole("article", { name: "Auto size in a heading" });
  const heading = box.getByRole("heading", { name: /^Changelog/ });
  await expect.element(heading.getByCss(":scope > div")).toHaveLength(0);
  await expect
    .element(box.getByText("Latest").element().parentElement)
    .toHaveProperty("tagName", "SPAN");
});

// https://github.com/ariakit/ariakit/pull/7863
test("keeps badge slots accessible unless explicitly hidden", async () => {
  await expect
    .element(
      page.getByRole("article", { name: "Decorative icon" }).getByText("★"),
    )
    .toHaveAttribute("aria-hidden", "true");

  const count = page
    .getByRole("article", { name: "Trailing count" })
    .getByText("12");
  await expect.element(count).toBeVisible();
  expect(count.element().parentElement).not.toHaveAttribute("aria-hidden");
  await expect
    .element(
      page
        .getByRole("article", { name: "Meaningful icon" })
        .getByRole("img", { name: "Starred" }),
    )
    .toBeVisible();
});
