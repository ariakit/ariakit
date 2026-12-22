import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("show/hide on click", async () => {
  const menu = page.getByRole("menu", { name: "File" });
  const fileItem = page.getByRole("menuitem", { name: "File" });
  const newTabItem = page.getByRole("menuitem", { name: "New Tab" });

  await expect.element(menu).not.toBeInTheDocument();
  await fileItem.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await expect.element(newTabItem).not.toHaveFocus();
  await newTabItem.click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
  await fileItem.click();
  await fileItem.click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
});

test("show/hide on enter", async () => {
  const menu = page.getByRole("menu", { name: "File" });
  const fileItem = page.getByRole("menuitem", { name: "File" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "New Tab" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  // React 18 can focus New Tab again while the menu opens.
  await expect.element(menu).toHaveAttribute("data-enter");
  await userEvent.tab({ shift: true });
  await expect.element(menu).toBeVisible();
  await expect.element(fileItem).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
});

test("show/hide on space", async () => {
  const menu = page.getByRole("menu", { name: "File" });
  const fileItem = page.getByRole("menuitem", { name: "File" });

  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "New Tab" }))
    .toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(menu).toHaveAttribute("data-enter");
  await userEvent.tab({ shift: true });
  await expect.element(menu).toBeVisible();
  await expect.element(fileItem).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveFocus();
});

test("show/hide on key down", async () => {
  const fileMenu = page.getByRole("menu", { name: "File" });
  const findItem = page.getByRole("menuitem", { name: "Find" });
  const findMenu = page.getByRole("menu", { name: "Find" });

  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(fileMenu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "New Tab" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(fileMenu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .toBeInTheDocument();
  await expect.element(page.getByRole("menu", { name: "Edit" })).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("menuitem", { name: "Emoji & Symbols" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("menuitem", { name: "Emoji & Symbols" }))
    .toHaveFocus();
  await userEvent.keyboard("f");
  await expect.element(findItem).toHaveFocus();
  await expect.element(findMenu).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(findMenu).toBeInTheDocument();
  await expect.element(findMenu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Search the Web" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(findItem).toHaveFocus();
  await expect.element(findMenu).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "View" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "View" }))
    .toBeInTheDocument();
  await expect.element(page.getByRole("menu", { name: "View" })).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Force Reload This Page" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "File" }))
    .toHaveFocus();
  await expect.element(fileMenu).toBeVisible();
});

test("typeahead from menu button continues after focus moves to menu", async () => {
  const menu = page.getByRole("menu", { name: "File" });
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toHaveAttribute("data-enter");
  await userEvent.tab({ shift: true });

  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "File" }))
    .toHaveFocus();

  await userEvent.keyboard("s");
  await expect
    .element(page.getByRole("menuitem", { name: "Save Page As" }))
    .toHaveFocus();

  await userEvent.keyboard("h");
  await expect
    .element(page.getByRole("menuitem", { name: "Share" }))
    .toHaveFocus();
});

test("typeahead on the button of a closed menu doesn't activate its items", async () => {
  const button = page.getByRole("menuitem", { name: "Document", exact: true });
  const menu = page.getByRole("menu", { name: "Document" });
  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("d");
  // Nothing on the page tells that the key press had no effect, so wait for the
  // frames in which an item would become active.
  await flushFrames();
  await expect
    .element(
      page.getByRole("menuitem", {
        name: "Document settings",
        includeHidden: true,
      }),
    )
    .not.toHaveAttribute("data-active-item");
});

test("show/hide on hover", async () => {
  const fileItem = page.getByRole("menuitem", { name: "File" });
  const fileMenu = page.getByRole("menu", { name: "File" });
  const viewItem = page.getByRole("menuitem", { name: "View" });

  await fileItem.hover();
  await expect.element(fileMenu).not.toBeInTheDocument();
  await fileItem.click();
  await expect.element(fileMenu).toBeVisible();
  await page.getByRole("menuitem", { name: "New Window" }).hover();
  await expect.element(fileMenu).toHaveFocus();
  await viewItem.hover();
  await expect.element(viewItem).toHaveFocus();
  await expect.element(fileMenu).not.toBeInTheDocument();
  await expect.element(page.getByRole("menu", { name: "View" })).toBeVisible();
  await page.getByRole("menuitem", { name: "Developer" }).hover();
  await page.getByRole("menuitem", { name: "View Source" }).hover();
  await fileItem.hover();
  await expect.element(fileMenu).toBeVisible();
  await expect
    .element(page.getByRole("menu", { name: "View" }))
    .not.toBeInTheDocument();
});

test("hide on escape", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("sh");
  await expect
    .element(page.getByRole("menuitem", { name: "Share" }))
    .toHaveFocus();
  await new Promise((resolve) => setTimeout(resolve, 600));
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("menuitem", { name: "Email Link" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("menuitem", { name: "File" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Share" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menu", { name: "File" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("menuitem", { name: "View" }).hover();
  await expect
    .element(page.getByRole("menu", { name: "View" }))
    .not.toBeInTheDocument();
});

for (const name of ["Search", "Rename", "Nested search", "Search blocks"]) {
  for (const key of ["ArrowRight", "ArrowLeft"] as const) {
    // https://github.com/ariakit/ariakit/issues/7409
    test(`${key} moves the caret in ${name}`, async () => {
      const menuName = name === "Search blocks" ? "Insert" : "Tools";
      await page.getByRole("menuitem", { name: menuName }).click();
      const popup =
        name === "Search blocks"
          ? page.getByRole("dialog", { name: menuName })
          : page.getByRole("menu", { name: menuName });
      const input = page.getByLabelText(name).element() as HTMLInputElement;
      await userEvent.click(input);
      input.setSelectionRange(1, 1);
      await expect.element(input).toHaveFocus();
      await expect.element(popup).toBeVisible();
      await userEvent.keyboard(`{${key}}`);
      await expect.element(input).toHaveFocus();
      await expect.element(popup).toBeVisible();
      const position = key === "ArrowRight" ? 2 : 0;
      expect(input.selectionStart).toBe(position);
      expect(input.selectionEnd).toBe(position);
      await userEvent.keyboard("{Escape}");
      await expect.element(popup).not.toBeInTheDocument();
      await expect
        .element(page.getByRole("menuitem", { name: menuName }))
        .toHaveFocus();
    });
  }
}

// https://github.com/ariakit/ariakit/issues/7409
test("ArrowLeft edits a field in a submenu without closing it", async () => {
  const menu = page.getByRole("menu", { name: "More options" });

  await page.getByRole("menuitem", { name: "Tools" }).click();
  await page.getByRole("menuitem", { name: "More options" }).click();
  const input = page
    .getByRole("textbox", { name: "Filter" })
    .element() as HTMLInputElement;
  await userEvent.click(input);
  input.setSelectionRange(1, 1);
  await expect.element(input).toHaveFocus();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(input).toHaveFocus();
  expect(input.selectionStart).toBe(0);
  await expect.element(menu).toBeVisible();
});

for (const key of ["ArrowRight", "ArrowLeft"] as const) {
  for (const target of ["menu", "item", "input edge"]) {
    // https://github.com/ariakit/ariakit/issues/7409
    test(`${key} traverses the menubar from ${target}`, async () => {
      const menu = page.getByRole("menu", { name: "Tools" });

      await page.getByRole("menuitem", { name: "Tools" }).click();
      if (target === "item") {
        await userEvent.keyboard("{ArrowDown}");
        await expect
          .element(page.getByRole("menuitem", { name: "New document" }))
          .toHaveFocus();
      } else if (target === "input edge") {
        const input = page
          .getByRole("menuitem", { name: "Rename" })
          .element() as HTMLInputElement;
        await userEvent.click(input);
        const position = key === "ArrowRight" ? 3 : 0;
        input.setSelectionRange(position, position);
        await expect.element(input).toHaveFocus();
      } else {
        await expect.element(menu).toHaveFocus();
      }
      await userEvent.keyboard(`{${key}}`);
      const next = key === "ArrowRight" ? "Format" : "Insert";
      await expect
        .element(page.getByRole("menuitem", { name: next }))
        .toHaveFocus();
      await expect.element(menu).not.toBeInTheDocument();
      await expect
        .element(
          page.getByRole(next === "Format" ? "menu" : "dialog", { name: next }),
        )
        .toBeVisible();
    });
  }
}

for (const key of ["ArrowDown", "ArrowUp"] as const) {
  // https://github.com/ariakit/ariakit/issues/7409
  test(`${key} keeps focus on Rename in a vertical menubar`, async () => {
    const menu = page.getByRole("menu", { name: "Tools" });

    await page.getByRole("checkbox", { name: "Vertical menubar" }).click();
    await page.getByRole("menuitem", { name: "Tools" }).click();
    const input = page
      .getByRole("menuitem", { name: "Rename" })
      .element() as HTMLInputElement;
    await userEvent.click(input);
    input.setSelectionRange(1, 1);
    await expect.element(input).toHaveFocus();
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard(`{${key}}`);
    await expect.element(input).toHaveFocus();
    await expect.element(menu).toBeVisible();
  });

  for (const name of ["Help", "Action"]) {
    // https://github.com/ariakit/ariakit/issues/7409
    test(`${key} keeps focus on ${name} in a vertical menubar`, async () => {
      const menu = page.getByRole("menu", { name: "Tools" });

      await page.getByRole("checkbox", { name: "Vertical menubar" }).click();
      await page.getByRole("menuitem", { name: "Tools" }).click();
      const control =
        name === "Help"
          ? page.getByRole("link", { name })
          : page.getByRole("button", { name });
      await userEvent.click(control);
      await expect.element(control).toHaveFocus();
      await expect.element(menu).toBeVisible();
      await userEvent.keyboard(`{${key}}`);
      await expect.element(control).toHaveFocus();
      await expect.element(menu).toBeVisible();
    });
  }
}

for (const target of ["menu container", "horizontal menu item"]) {
  for (const key of ["ArrowDown", "ArrowUp"] as const) {
    // https://github.com/ariakit/ariakit/issues/7415
    test(`${key} follows vertical RTL menubar order from the ${target}`, async () => {
      const documentMenu = page.getByRole("menu", { name: "Document" });

      if (target === "horizontal menu item") {
        await page.getByRole("checkbox", { name: "Horizontal menus" }).click();
      }
      await page.getByRole("menuitem", { name: "Document" }).click();
      await expect.element(documentMenu).toHaveFocus();
      if (target === "horizontal menu item") {
        await userEvent.keyboard("{ArrowRight}");
        await expect
          .element(page.getByRole("menuitem", { name: "Document settings" }))
          .toHaveFocus();
      }
      await userEvent.keyboard(`{${key}}`);
      const next = key === "ArrowDown" ? "History" : "Zoom";
      await expect
        .element(page.getByRole("menuitem", { name: next }))
        .toHaveFocus();
      await expect
        .element(page.getByRole("menu", { name: next }))
        .toBeVisible();
      await expect
        .element(page.getByRole("menuitem", { name: next }))
        .toHaveAttribute("aria-expanded", "true");
      await expect.element(documentMenu).not.toBeInTheDocument();
    });
  }
}
