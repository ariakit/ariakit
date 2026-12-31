import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("arrow navigation reveals overflow actions and skips the disclosure", async () => {
  const save = page.getByRole("button", { name: "Save" });
  const actions = page.getByRole("group", { name: "More actions" });
  const more = page.getByRole("button", { name: "More" });
  await expect.element(actions).toHaveStyle("opacity: 0");
  await expect.element(actions).toHaveStyle("pointer-events: none");
  await expect.element(more).not.toBeInTheDocument();
  await save.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Print" }))
    .toHaveFocus();
  await expect.element(actions).toHaveStyle("opacity: 1");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(save).toHaveFocus();
});

test("the disclosure joins the toolbar only while focused", async () => {
  const more = page.getByRole("button", { name: "More" });
  await page
    .getByRole("button", { includeHidden: true })
    .filter({ hasText: "More" })
    .click();
  await expect.element(more).toHaveFocus();
  await expect.element(more).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Print" }))
    .toHaveFocus();
  await expect.element(more).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("button", { name: "Save" }))
    .toHaveFocus();
});
