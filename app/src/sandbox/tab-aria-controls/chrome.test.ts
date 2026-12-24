import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("controls the selected panel while it is mounted", async () => {
  const sales = page.getByRole("tab", { name: "Sales" });
  const traffic = page.getByRole("tab", { name: "Traffic" });
  await expect.element(sales).toHaveAttribute("aria-selected", "true");
  await expect.element(sales).not.toHaveAttribute("aria-controls");

  await page.getByRole("button", { name: "Load reports" }).click();
  await expect.element(sales).toHaveAttribute("aria-controls", "sales-panel");
  await expect.element(traffic).not.toHaveAttribute("aria-controls");

  // Arrow keys don't select a tab here.
  await sales.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(traffic).toHaveFocus();
  await expect.element(sales).toHaveAttribute("aria-controls", "sales-panel");
  await expect.element(traffic).not.toHaveAttribute("aria-controls");

  await userEvent.keyboard("{Enter}");
  await expect
    .element(traffic)
    .toHaveAttribute("aria-controls", "traffic-panel");
  await expect.element(sales).not.toHaveAttribute("aria-controls");

  await page.getByRole("button", { name: "Unload reports" }).click();
  await expect.element(traffic).not.toHaveAttribute("aria-controls");
  await expect.element(traffic).toHaveAttribute("aria-selected", "true");
});

test(
  "does not render the unselected tabs again when the panels mount",
  // Strict Mode is off because it renders each component twice.
  { meta: { strictMode: false } },
  async () => {
    const renders = page.getByRole("status");
    await expect
      .element(page.getByRole("tab", { name: "Sales" }))
      .toHaveAttribute("aria-selected", "true");
    // No state shows that the renders of the mount are complete.
    await flushFrames();
    const rendersBefore = renders.element().textContent;

    await page.getByRole("button", { name: "Load reports" }).click();
    await expect
      .element(page.getByRole("tab", { name: "Sales" }))
      .toHaveAttribute("aria-controls", "sales-panel");
    // A late render of the other tabs would come in a later frame.
    await flushFrames();
    await expect.element(renders).toHaveTextContent(rendersBefore);
  },
);

test("controls nothing when the selected tab has no panel", async () => {
  const note = page.getByRole("region", { name: "Note" });
  const text = note.getByRole("tab", { name: "Text" });
  const history = note.getByRole("tab", { name: "History" });
  const panel = note.getByRole("tabpanel");
  await expect.element(panel).toBeVisible();
  await expect
    .element(text)
    .toHaveAttribute("aria-controls", panel.element().id);

  await history.click();
  await expect.element(history).toHaveAttribute("aria-selected", "true");
  await expect.element(panel).not.toBeInTheDocument();
  await expect.element(text).not.toHaveAttribute("aria-controls");
  await expect.element(history).not.toHaveAttribute("aria-controls");
});
