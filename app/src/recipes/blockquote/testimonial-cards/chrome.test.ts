import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each quote in a caption outside it", async () => {
  const list = page.getByRole("list", { name: "Testimonials" });
  const items = list.getByRole("listitem");
  await expect.element(items).toHaveLength(2);
  for (const card of items.all()) {
    const quote = card.getByRole("blockquote");
    const caption = card
      .getByRole("figure")
      .element()
      .querySelector("figcaption");
    expect(caption).not.toBeNull();
    expect(quote.element().contains(caption)).toBe(false);
  }
  await expect.element(list.getByText("Rosa Delgado")).toBeVisible();
  // The name follows the avatar, so the avatar stays decorative.
  const initials = list.getByText("RD").element();
  expect(initials.closest("[aria-hidden='true']")).not.toBeNull();
});
