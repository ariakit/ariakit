import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Room" });

test("sorts the rooms into groups and chooses one", async () => {
  await input.click();
  const groups = page.getByRole("group");
  await expect.element(groups).toHaveLength(3);
  await userEvent.keyboard("floor 3");
  const free = page.getByRole("group", { name: "Free for 6 people" });
  const small = page.getByRole("group", { name: "Too small" });
  await expect
    .element(free.getByRole("option"))
    .toMatchTextContent(/Orchard.*6 seats/);
  await expect.element(small.getByRole("option")).toMatchTextContent(/Dune/);
  await expect.element(groups).toHaveLength(2);
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Orchard");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("reaches a busy room but doesn't choose it", async () => {
  await input.click();
  await userEvent.keyboard("glacier");
  const glacier = page.getByRole("option", { name: /Glacier/ });
  await expect.element(glacier).toHaveAttribute("aria-disabled", "true");
  await expect.element(glacier).toMatchTextContent("Free at 4:00 PM");
  await expectActiveDescendant(glacier);
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("glacier");
});

test("tells when no room matches", async () => {
  await input.click();
  await userEvent.keyboard("No matching room");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No rooms found");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
});
