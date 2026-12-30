import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7115
test("shows the tooltip on hover when the anchor renders the disabled button", async () => {
  await page.getByRole("button", { name: "Delete file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to delete files",
      }),
    )
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7115
test("shows the tooltip on hover when the disabled button renders the anchor", async () => {
  await page.getByRole("button", { name: "Share file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", { name: "You need permission to share files" }),
    )
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7115
test("shows the tooltip on hover when the anchor itself is the disabled one", async () => {
  await page.getByRole("button", { name: "Export file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to export files",
      }),
    )
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7115
test("shows the tooltip on keyboard focus in both composition orders", async () => {
  const deleteFileButton = page.getByRole("button", { name: "Delete file" });
  const shareFileButton = page.getByRole("button", { name: "Share file" });

  await userEvent.tab();
  await expect.element(deleteFileButton).toHaveFocus();
  await expect
    .element(deleteFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to delete files",
      }),
    )
    .toBeVisible();
  await userEvent.tab();
  await expect.element(shareFileButton).toHaveFocus();
  await expect
    .element(shareFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(
      page.getByRole("tooltip", { name: "You need permission to share files" }),
    )
    .toBeVisible();
});

test("does not show the tooltip on hover when the consumer opts out for disabled anchors", async () => {
  await page.getByRole("button", { name: "Archive file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to archive files",
      }),
    )
    .not.toBeInTheDocument();
});

test("still shows the tooltip on keyboard focus when hover is opted out", async () => {
  const archiveFileButton = page.getByRole("button", { name: "Archive file" });

  // The same anchor and tooltip as the test above, so that one fails instead of
  // passing vacuously if this tooltip ever stops opening at all. Tab in from
  // the preceding anchor, because a tooltip opens on focus only when Ariakit
  // sees the focus as keyboard focus.
  page.getByRole("button", { name: "Export file" }).element().focus();
  await userEvent.tab();
  await expect.element(archiveFileButton).toHaveFocus();
  await expect
    .element(archiveFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to archive files",
      }),
    )
    .toBeVisible();
});

test("lets a callback decide whether a disabled anchor shows on hover", async () => {
  // The callback returns false for this anchor's reason, so a callback that is
  // ignored, coerced to a truthy object, or handed the wrong target would show
  // the tooltip here.
  await page.getByRole("button", { name: "Restore file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to restore files",
      }),
    )
    .not.toBeInTheDocument();
});

test("still shows the tooltip on keyboard focus when a callback declines hover", async () => {
  const restoreFileButton = page.getByRole("button", { name: "Restore file" });

  // The same anchor and tooltip as the test above, so that one fails instead of
  // passing vacuously if this tooltip ever stops opening at all.
  page.getByRole("button", { name: "Archive file" }).element().focus();
  await userEvent.tab();
  await expect.element(restoreFileButton).toHaveFocus();
  await expect
    .element(restoreFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "You need permission to restore files",
      }),
    )
    .toBeVisible();
});

test("shows the tooltip on hover when the rendered element declares itself disabled", async () => {
  // Ariakit resolved no disabled state here, so the anchor still shows its
  // tooltip on hover, the way it did before the hover decision started reading
  // the element.
  await page.getByRole("button", { name: "Publish file" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Publishing needs a reviewer" }))
    .toBeVisible();
});

test("shows the tooltip on keyboard focus when the rendered element declares itself disabled", async () => {
  const publishFileButton = page.getByRole("button", { name: "Publish file" });

  // The pointer and keyboard halves have to agree. Revealing on focus while
  // withholding on hover is what the truly disabled rule exists to prevent, in
  // reverse.
  page.getByRole("button", { name: "Restore file" }).element().focus();
  await userEvent.tab();
  await expect.element(publishFileButton).toHaveFocus();
  await expect
    .element(publishFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(page.getByRole("tooltip", { name: "Publishing needs a reviewer" }))
    .toBeVisible();
});

test("keeps truly disabled anchors out of pointer reach", async () => {
  // Focusable applies `pointer-events: none` to truly disabled elements, so no
  // mouse move can reach these anchors and the shield is the behavior here. The
  // hover decision is covered by the two tests below, where it's lifted.
  await expect
    .element(page.getByRole("button", { name: "Rename file" }))
    .toHaveStyle("pointer-events: none");
  await expect
    .element(page.getByRole("button", { name: "Move file" }))
    .toHaveStyle("pointer-events: none");
});

test("does not show the tooltip on hover for a truly disabled anchor that keeps pointer events", async () => {
  const button = page.getByRole("button", { name: "Duplicate file" });

  // Restoring pointer events is what makes this the hover decision's own test:
  // the mouse move reaches the anchor and only the resolved disabled state can
  // keep the tooltip closed.
  await expect.element(button).toHaveStyle("pointer-events: auto");
  await button.hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Duplicating is unavailable" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7116
test("does not show the tooltip on hover when the truly disabled state is below the anchor", async () => {
  const button = page.getByRole("button", { name: "Print file" });

  await expect.element(button).toHaveStyle("pointer-events: auto");
  await button.hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Printing is unavailable" }))
    .not.toBeInTheDocument();
});

test("opens a delayed tooltip on hover", async () => {
  await page.getByRole("button", { name: "Preview file" }).hover();
  // The provider delays the show by 150ms, and nothing observable tracks the
  // pending timeout, so the wait has to cross it. This is the control for the
  // test below, which uses the same delay.
  await new Promise((resolve) => setTimeout(resolve, 250));
  await expect
    .element(page.getByRole("tooltip", { name: "Opens a read-only preview" }))
    .toBeVisible();
});

test("does not open a delayed tooltip when the anchor turns truly disabled while it is pending", async () => {
  const button = page.getByRole("button", { name: "Sync file" });

  await button.hover();
  // Hovering revoked the access that kept this anchor explainable, so it is
  // truly disabled by now and dropped out of the tab order.
  await expect.element(button).not.toHaveAttribute("tabindex");
  // Same 150ms show timeout as the control above, and still nothing observable
  // to poll, so cross it before asserting the tooltip stayed closed.
  await new Promise((resolve) => setTimeout(resolve, 250));
  await expect
    .element(page.getByRole("tooltip", { name: "Syncing needs access" }))
    .not.toBeInTheDocument();
});

test("shows the tooltip on hover when the rendered button is disabled with focusable false", async () => {
  // `focusable={false}` makes the button's disabled props inoperative, so the
  // anchor keeps the element keyboard reachable and reveals on focus. Hover has
  // to agree, or the tooltip becomes keyboard-only.
  await page.getByRole("button", { name: "Compress file" }).hover();
  await expect
    .element(
      page.getByRole("tooltip", { name: "Compression runs in the background" }),
    )
    .toBeVisible();
});

test("shows the tooltip on keyboard focus when the rendered button is disabled with focusable false", async () => {
  const compressFileButton = page.getByRole("button", {
    name: "Compress file",
  });

  // The keyboard half of the parity the test above locks in.
  page.getByRole("button", { name: "Preview file" }).element().focus();
  await userEvent.tab();
  await expect.element(compressFileButton).toHaveFocus();
  await expect
    .element(compressFileButton)
    .toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(
      page.getByRole("tooltip", { name: "Compression runs in the background" }),
    )
    .toBeVisible();
});

test("does not show the tooltip on hover when the anchor is disabled with focusable false", async () => {
  // With `focusable={false}` the anchor has no tab stop and no focus reveal, so
  // revealing on hover would reach pointer users alone. No pointer-events
  // shield applies here, so the hover decision itself is what this asserts.
  await expect
    .element(page.getByText("Encrypt file"))
    .not.toHaveAttribute("tabindex");
  await page.getByText("Encrypt file").hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Encryption is unavailable" }))
    .not.toBeInTheDocument();
});

test("does not open a delayed tooltip when the anchor loses focusable while it is pending", async () => {
  await page.getByText("Upload file").hover();
  // Hovering locked the upload, so the anchor is now disabled with
  // `focusable={false}` and out of the tab order.
  await expect
    .element(page.getByText("Upload file"))
    .not.toHaveAttribute("tabindex");
  // Same 150ms show timeout as the "Preview file" control above, and still
  // nothing observable to poll, so cross it before asserting the tooltip stayed
  // closed.
  await new Promise((resolve) => setTimeout(resolve, 250));
  await expect
    .element(
      page.getByRole("tooltip", { name: "Uploading needs a connection" }),
    )
    .not.toBeInTheDocument();
});

test("shows the tooltip on hover when the rendered element carries the attribute with a false value", async () => {
  // Only Ariakit's stamped value counts, so a render component emitting
  // data-truly-disabled="false" for its own styling keeps its hover behavior.
  await page.getByRole("button", { name: "Tag file" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Tags help you find files" }))
    .toBeVisible();
});

test("keeps the disabled semantics on accessible disabled anchors", async () => {
  await expect
    .element(page.getByRole("button", { name: "Delete file" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("button", { name: "Share file" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("button", { name: "Export file" }))
    .toHaveAttribute("aria-disabled", "true");
});

test("does not put accessible disabled anchors in the pressed state", async () => {
  // Activation stays suppressed on these anchors, so Space must not make them
  // look pressed either, in either composition order.
  const anchorFirst = page.getByRole("button", { name: "Delete file" });
  anchorFirst.element().focus();
  // Space falls back to the active element, so an anchor that stopped being
  // focusable would leave these assertions passing against the body.
  await expect.element(anchorFirst).toHaveFocus();
  await userEvent.keyboard("{Space>}");
  await expect.element(anchorFirst).not.toHaveAttribute("data-active");
  await userEvent.keyboard("{/Space}");

  const buttonFirst = page.getByRole("button", { name: "Share file" });
  buttonFirst.element().focus();
  await expect.element(buttonFirst).toHaveFocus();
  await userEvent.keyboard("{Space>}");
  await expect.element(buttonFirst).not.toHaveAttribute("data-active");
  await userEvent.keyboard("{/Space}");
});

test("does not activate accessible disabled anchors", async () => {
  const count = page.getByText("Activations: 0");
  for (const action of ["Delete", "Share", "Export", "Archive", "Restore"]) {
    const button = page.getByRole("button", { name: `${action} file` });
    await expect.element(button).toBeDisabled();
    // Send the click even though Playwright sees a disabled control.
    await button.click({ force: true });
    await expect.element(count).toBeInTheDocument();
  }
  // An enabled button with the same handler proves the counter is working.
  await page.getByRole("button", { name: "Download file" }).click();
  await expect.element(page.getByText("Activations: 1")).toBeInTheDocument();
});
