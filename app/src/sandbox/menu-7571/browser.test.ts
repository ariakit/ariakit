import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

// https://github.com/ariakit/ariakit/issues/7571
test("keeps the page in place when a submenu with an external store reopens", async () => {
  const blogsItem = page.getByRole("menuitem", { name: "Blogs" });
  const alphaItem = page.getByRole("menuitem", { name: "Alpha" });

  const button = page.getByRole("button", { name: "Menu" });
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  button.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(blogsItem).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(alphaItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Bravo" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(blogsItem).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("menu")).toHaveLength(0);

  const scrollY = window.scrollY;
  expect(scrollY).toBeGreaterThan(0);
  const scroll = await recordScrollEvents();

  await userEvent.keyboard("{Space}");
  await expect.element(blogsItem).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(alphaItem).toHaveFocus();
  await expect.element(alphaItem).toBeInViewport();

  expect(await scroll.events()).not.toContain("document");
  expect(window.scrollY).toBe(scrollY);
});
