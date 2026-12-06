import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("names each quote in a caption outside it", () => {
  const list = q.within(q.list("Testimonials"));
  const items = list.listitem.all();
  expect(items).toHaveLength(2);
  for (const item of items) {
    const card = q.within(item);
    const quote = card.blockquote();
    const caption = card.figure().querySelector("figcaption");
    expect(caption).not.toBeNull();
    expect(quote.contains(caption)).toBe(false);
  }
  expect(list.text("Rosa Delgado")).toBeVisible();
  // The name follows the avatar, so the avatar stays decorative.
  expect(list.text("RD")).toHaveAttribute("aria-hidden", "true");
});
