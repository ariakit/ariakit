import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// The expanded block scrolls into view smoothly, and nothing on the page tracks
// the end of the scroll, so boxes are read once the page stops moving between
// frames.
async function waitForScrollEnd() {
  let start = scrollY;
  await expect
    .poll(async () => {
      await flushFrames();
      const end = scrollY;
      const stopped = end === start;
      start = end;
      return stopped;
    })
    .toBe(true);
}

function getBox(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  return box;
}

test("fits the expanded block between the sticky header and footer", async () => {
  // The block with file tabs starts near the sticky footer, so the expanded
  // block must scroll into view and stop short of both sticky bars.
  await page.getByRole("button", { name: "Mostrar as 36 linhas" }).click();
  const collapse = page.getByRole("button", { name: "Mostrar menos linhas" });
  await expect.element(collapse).toBeInViewport({ ratio: 1 });
  await waitForScrollEnd();
  const header = getBox(page.getByRole("banner"));
  const footer = getBox(page.getByRole("contentinfo"));
  const tabs = getBox(page.getByRole("tablist", { name: "Arquivos" }));
  const button = getBox(collapse);
  expect(tabs.y).toBeGreaterThanOrEqual(header.y + header.height);
  expect(button.y + button.height).toBeLessThanOrEqual(footer.y);
});

test("fits the expanded block in a dialog", async () => {
  await page.getByRole("button", { name: "Open use-users.ts" }).click();
  const dialog = page.getByRole("dialog", { name: "use-users.ts" });
  await dialog.getByRole("button", { name: "Show all 36 lines" }).click();
  const collapse = dialog.getByRole("button", { name: "Show fewer lines" });
  await expect.element(collapse).toBeInViewport({ ratio: 1 });
  await waitForScrollEnd();
  // The dialog doesn't scroll, so expanded code taller than the dialog would
  // push the button out of it.
  const dialogBox = getBox(dialog);
  const button = getBox(collapse);
  expect(button.y + button.height).toBeLessThanOrEqual(
    dialogBox.y + dialogBox.height,
  );
});

test("fits the expanded block in a popover", async () => {
  await page.getByRole("button", { name: "Preview use-users.ts" }).click();
  const popover = page.getByRole("dialog", { name: "Preview of use-users.ts" });
  // The popover scales in. A click on a moving button retries, and a retry can
  // scroll the button to the top of the screen, which leaves the popover less
  // room. The code block inside keeps its scroll-driven animations, so only the
  // transitions of the popover itself end.
  await expect.poll(() => popover.element().getAnimations().length).toBe(0);
  await popover.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(popover.getByRole("button", { name: "Show fewer lines" }))
    .toBeInViewport({ ratio: 1 });
  await waitForScrollEnd();
  // The popover grows with its content, so it must stay in the room that it has
  // on the screen.
  await expect.element(popover).toBeInViewport({ ratio: 1 });
});

test("keeps the expanded state across file tabs", async () => {
  await page.getByRole("button", { name: "Mostrar as 36 linhas" }).click();
  // The block with a title of the same name has a region too.
  await expect
    .element(
      page
        .getByRole("tabpanel", { name: "use-users.ts" })
        .getByRole("region", { name: "use-users.ts" }),
    )
    .toHaveFocus();
  // The style sheet is shorter than the lines that the block shows.
  await page.getByRole("tab", { name: "users.css" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "users.css" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: /Mostrar/ }))
    .toHaveLength(0);
  await page.getByRole("tab", { name: "use-users.ts" }).click();
  const collapse = page.getByRole("button", { name: "Mostrar menos linhas" });
  await expect.element(collapse).toBeVisible();
  await expect.element(collapse).toHaveAttribute("aria-expanded", "true");
});

test("follows the state from outside without moving the focus", async () => {
  const toggle = page.getByRole("button", {
    name: "Show all lines of use-users.ts",
  });
  await toggle.click();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toBeVisible();
  await expect.element(toggle).toHaveFocus();
  await page.getByRole("button", { name: "Show fewer lines" }).click();
  await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveFocus();
});

test("doesn't move the focus after a toggle that the page ignores", async () => {
  await page
    .getByRole("button", { name: "Lock the state of use-users.ts" })
    .click();
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toBeVisible();
  const toggle = page.getByRole("button", {
    name: "Show all lines of use-users.ts",
  });
  await toggle.click();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toBeVisible();
  await expect.element(toggle).toHaveFocus();
});

test("moves the focus to wrapped code that the button expands", async () => {
  await page.getByRole("button", { name: "Show all wrapped lines" }).click();
  const collapse = page.getByRole("button", {
    name: "Show fewer wrapped lines",
  });
  const id = collapse.element().getAttribute("aria-controls");
  const code = page.getByCss(`[id="${id}"]`);
  await expect.element(code).toHaveFocus();
  // Wrapped code takes the focus, but it's not a tab stop.
  await expect.element(code).not.toHaveAttribute("tabindex", "0");
});

test("moves the focus after a state that the page applies in a transition", async () => {
  await page
    .getByRole("button", { name: "Show all lines after a transition" })
    .click();
  await expect
    .element(
      page.getByRole("region", { name: "Hook that expands in a transition" }),
    )
    .toHaveFocus();
  await page
    .getByRole("button", { name: "Show fewer lines after a transition" })
    .click();
  await expect
    .element(
      page.getByRole("button", { name: "Show all lines after a transition" }),
    )
    .toHaveFocus();
});

test("moves the focus to the code from a click on it in a dialog", async () => {
  await page.getByRole("button", { name: "Open use-users.ts" }).click();
  const dialog = page.getByRole("dialog", { name: "use-users.ts" });
  const code = dialog.getByRole("region", { name: "Hook in a dialog" });
  // A click on the top of the collapsed code, far from the button, focuses the
  // dialog around it first.
  const box = getBox(code);
  await userEvent.pointer({
    coords: { x: box.x + 80, y: box.y + 40 },
    keys: "[MouseLeft]",
  });
  await expect
    .element(dialog.getByRole("button", { name: "Show fewer lines" }))
    .toBeVisible();
  await expect.element(code).toHaveFocus();
});

test("doesn't move the focus from the body after a toggle that the page ignores", async () => {
  await page
    .getByRole("button", { name: "Lock the state of use-users.ts" })
    .click();
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await page.getByText(/^The hook loads the users of a team/).click();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .not.toHaveFocus();
  // A state from outside that doesn't take the focus, such as a keyboard
  // shortcut on the page.
  const toggle = page
    .getByRole("button", { name: "Show all lines of use-users.ts" })
    .element();
  if (!(toggle instanceof HTMLButtonElement)) {
    throw new Error("Missing toggle button");
  }
  toggle.click();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toBeVisible();
  await expect.element(document.body).toHaveFocus();
});

test("doesn't move the focus after a toggle that the page ignores and a scroll", async () => {
  await page
    .getByRole("button", { name: "Lock the state of use-users.ts" })
    .click();
  const expand = page.getByRole("button", { name: "Show all 36 lines" });
  await expand.click();
  await expect.element(expand).toHaveFocus();
  const top = scrollY;
  await commands.wheel(0, 600);
  // The page sees the new scroll position only after the wheel event.
  await expect.poll(() => scrollY).toBeGreaterThan(top);
  // A state from outside that doesn't take the focus, such as a timer.
  const toggle = page
    .getByRole("button", { name: "Show all lines of use-users.ts" })
    .element();
  if (!(toggle instanceof HTMLButtonElement)) {
    throw new Error("Missing toggle button");
  }
  toggle.click();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toBeVisible();
  // Neither the code of this block nor the code of the file tabs, which has the
  // same name, takes the focus.
  await expect
    .element(
      page
        .getByRole("region", { name: "use-users.ts" })
        .and(page.getByCss(":focus")),
    )
    .toHaveLength(0);
});

test("names the copy button after the selected file in another language", async () => {
  await expect
    .element(page.getByRole("button", { name: "Copiar use-users.ts" }))
    .toBeInTheDocument();
  await page.getByRole("tab", { name: "users.css" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copiar use-users.ts" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Copiar users.css" }))
    .toBeInTheDocument();
});

test("labels the scroll buttons of the file tabs in another language", async () => {
  await expect
    .element(
      page.getByRole("button", {
        name: "Arquivos anteriores",
        includeHidden: true,
      }),
    )
    .toBeInTheDocument();
  await expect
    .element(
      page.getByRole("button", {
        name: "Próximos arquivos",
        includeHidden: true,
      }),
    )
    .toBeInTheDocument();
});
