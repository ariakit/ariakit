import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("marks the answers with words after a wrong check", async () => {
  const group = page.getByRole("radiogroup", {
    name: "What should name a group of radio buttons?",
  });
  const check = page.getByRole("button", { name: "Check" });
  await expect.element(check).toHaveAttribute("aria-disabled", "true");
  await group.getByText("A title attribute on the group").click();
  await check.click();
  await expect
    .element(
      group.getByRole("radio", {
        name: "A title attribute on the group Your answer",
      }),
    )
    .toBeDisabled();
  await expect
    .element(
      group.getByRole("radio", {
        name: "A visible label for the group Correct answer",
      }),
    )
    .toBeDisabled();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent(
      "Not quite. A visible label names the group for everyone.",
    );
  await expect
    .element(page.getByRole("button", { name: "Try again" }))
    .toHaveFocus();
});

test("starts over and keeps focus on the button", async () => {
  const group = page.getByRole("radiogroup", {
    name: "What should name a group of radio buttons?",
  });
  await group.getByText("A visible label for the group").click();
  await page.getByRole("button", { name: "Check" }).click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent(
      "Correct. A visible label names the group for everyone.",
    );
  await page.getByRole("button", { name: "Try again" }).click();
  const check = page.getByRole("button", { name: "Check" });
  await expect.element(check).toHaveFocus();
  await expect.element(check).toHaveAttribute("aria-disabled", "true");
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
  await expect
    .element(
      group.getByRole("radio", { name: "A visible label for the group" }),
    )
    .not.toBeChecked();
  await expect
    .element(
      group.getByRole("radio", { name: "A visible label for the group" }),
    )
    .toBeEnabled();
});
