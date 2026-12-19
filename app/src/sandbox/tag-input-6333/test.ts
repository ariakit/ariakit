import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6333
test("splits string delimiters with regex metacharacters literally", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Dot tags" }),
    "one.two.",
  );
  await expect
    .element(page.getByText("Dot tags values: one, two"))
    .toBeVisible();
});

test("does not throw on string delimiters that are invalid regex patterns", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Plus tags" }),
    "one+two+",
  );
  await expect
    .element(page.getByText("Plus tags values: one, two"))
    .toBeVisible();
});

test("does not freeze on string delimiters that match empty regexes", async () => {
  await userEvent.type(
    page.getByRole("textbox", { name: "Pipe tags" }),
    "one|two|",
  );
  await expect
    .element(page.getByText("Pipe tags values: one, two"))
    .toBeVisible();
});
