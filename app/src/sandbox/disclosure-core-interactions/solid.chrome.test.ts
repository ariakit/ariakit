import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("a controlled answer can decline a request to open", async () => {
  const answer = page.getByRole("button", { name: "Show answer" });
  const requests = page.getByRole("status", { name: "Requests" });
  const sources = page.getByRole("button", { name: "Sources" });
  await answer.click();
  await expect.element(requests).toHaveTextContent("1");
  await expect.element(answer).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByText("Sources", { exact: true }))
    .not.toBeVisible();

  await page.getByRole("button", { name: "Grant access" }).click();
  await expect.element(answer).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("region", { name: "Answer" });
  await expect.element(panel).toBeVisible();
  await expect
    .element(answer)
    .toHaveAttribute("aria-controls", panel.element().id);
  await expect.element(requests).toHaveTextContent("1");
  await expect.element(sources).toHaveAttribute("aria-expanded", "false");
  await expect.element(sources).not.toHaveAttribute("aria-controls");

  await sources.click();
  const guide = page.getByText("Field guide");
  await expect.element(guide).toBeVisible();
  await expect
    .element(sources)
    .toHaveAttribute("aria-controls", guide.element().id);
  await expect.element(page.getByText("Sources loaded")).toBeVisible();
  await sources.click();
  await expect.element(guide).not.toBeInTheDocument();
  await expect.element(sources).not.toHaveAttribute("aria-controls");
  await expect.element(page.getByText("Sources offline")).toBeVisible();
  await expect.element(answer).toHaveAttribute("aria-expanded", "true");
});

test("a composed shortcut honors cancellation and opens once", async () => {
  const shortcut = page.getByRole("button", { name: "Show notes" });
  const status = page.getByRole("status", { name: "Shortcut" });
  await shortcut.click();
  await expect.element(status).toHaveTextContent("Finish editing first");
  await expect.element(shortcut).toHaveAttribute("aria-expanded", "false");

  await page.getByRole("button", { name: "Finish editing" }).click();
  await shortcut.click();
  await expect.element(shortcut).toHaveAttribute("aria-expanded", "true");
  await expect.element(status).toHaveTextContent("Notes opened");
  await shortcut.click();
  await expect.element(shortcut).toHaveAttribute("aria-expanded", "true");
  await expect.element(status).toHaveTextContent("Use Notes to close");
});

test("the remaining trigger takes over after shortcut removal", async () => {
  const notes = page.getByRole("button", { name: "Notes", exact: true });
  const shortcut = page.getByRole("button", { name: "Show notes" });
  const sidebar = page.getByRole("button", { name: "Toggle sidebar" });
  await page.getByRole("button", { name: "Finish editing" }).click();
  await shortcut.click();
  await expect.element(shortcut).toHaveAttribute("aria-expanded", "true");
  await expect.element(notes).toHaveAttribute("aria-expanded", "false");
  await sidebar.click();
  await expect.element(shortcut).not.toHaveAttribute("aria-controls");
  await sidebar.click();
  await expect.element(shortcut).toHaveAttribute("aria-controls", "notes");
  await expect.element(page.getByText("Personal notes")).toBeVisible();

  await page.getByRole("button", { name: "Unpin shortcut" }).click();
  await expect.element(shortcut).not.toBeInTheDocument();
  await expect.element(notes).toHaveAttribute("aria-expanded", "true");
  await notes.click();
  await expect.element(page.getByText("Personal notes")).not.toBeVisible();
});
