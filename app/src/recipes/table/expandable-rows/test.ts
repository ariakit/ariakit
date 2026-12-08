import { click, q } from "@ariakit/test";
import { expect, test } from "vitest";

const getDetails = (button: HTMLElement) => {
  const id = button.getAttribute("aria-controls");
  return id ? document.getElementById(id) : null;
};

test("opens the details with the button or a click on the row", async () => {
  const button = q.button("Details of 8f3a2c1");
  expect(q.button("Details of d41b9e7")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(getDetails(button)).not.toBeVisible();

  // The row clicks its button but doesn't focus it.
  await click(q.text("Add delivery window to the order summary"));
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(getDetails(button)).toBeVisible();
  expect(getDetails(button)).toHaveTextContent("Install dependencies");
  expect(button).not.toHaveFocus();

  await click(button);
  expect(button).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => getDetails(button)).not.toBeVisible();
});

test("follows the commit link without toggling the row", async () => {
  await click(q.link("8f3a2c1"));
  expect(q.button("Details of 8f3a2c1")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});
