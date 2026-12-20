import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the field after the group only while Other is checked", async () => {
  const field = page.getByRole("textbox", {
    name: "Where did you hear about us?",
  });
  await expect.element(field).toHaveLength(0);
  await page.getByRole("radio", { name: "Other" }).click();
  await expect.element(field).toBeVisible();
  // Focus stays on the radio, and Tab moves into the field next.
  await expect
    .element(page.getByRole("radio", { name: "Other" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(field).toHaveFocus();
  await page.getByRole("radio", { name: "Social media" }).click();
  await expect.element(field).toHaveLength(0);
});

test("keeps the field out of the radio group", async () => {
  await page.getByRole("radio", { name: "Other" }).click();
  await expect
    .element(
      page.getByRole("textbox", { name: "Where did you hear about us?" }),
    )
    .toBeVisible();
  const group = page.getByRole("radiogroup", {
    name: "How did you hear about us?",
  });
  await expect
    .element(
      group.getByRole("textbox", { name: "Where did you hear about us?" }),
    )
    .not.toBeInTheDocument();
});

test("keeps the typed text when Other is checked again", async () => {
  await page.getByRole("radio", { name: "Other" }).click();
  await userEvent.type(
    page.getByRole("textbox", { name: "Where did you hear about us?" }),
    "Podcast",
  );
  await page.getByRole("radio", { name: "Social media" }).click();
  await page.getByRole("radio", { name: "Other" }).click();
  await expect
    .element(
      page.getByRole("textbox", { name: "Where did you hear about us?" }),
    )
    .toHaveValue("Podcast");
});
