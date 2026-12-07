import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

test("announces the count with its phrase", async () => {
  expect(q.status()).toHaveTextContent("0 items in your cart");
  await click(q.button("Add to cart"));
  expect(q.status()).toHaveTextContent("1 item in your cart");
  await click(q.button("Add to cart"));
  expect(q.status()).toHaveTextContent("2 items in your cart");
  await click(q.button("Remove one"));
  expect(q.status()).toHaveTextContent("1 item in your cart");
});
