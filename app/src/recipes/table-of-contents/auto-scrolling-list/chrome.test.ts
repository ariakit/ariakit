import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("scrolls only its own box to keep the current link in view", async () => {
  const nav = page.getByRole("navigation", { name: "Releases" });
  const last = nav.getByRole("link", { name: "Version 2.1.0" });
  await expect.element(last).not.toBeInViewport();
  const root = document.documentElement;
  const end = root.scrollHeight - root.clientHeight;
  window.scrollTo(0, end);
  await expect.element(last).toHaveAttribute("aria-current", "location");
  // The sidebar body scrolls to the link, and the page keeps its place.
  await expect.element(last).toBeInViewport();
  await expect
    .poll(() => {
      const link = last.element();
      const box = link.closest(".ui-shell-sidebar-body");
      if (!box) return false;
      const boxRect = box.getBoundingClientRect();
      const rect = link.getBoundingClientRect();
      return rect.top >= boxRect.top && rect.bottom <= boxRect.bottom;
    })
    .toBe(true);
  expect(window.scrollY).toBe(end);
});

test("keeps the rows of the sections on screen in view", async () => {
  // In a short window, the current link fits in the sidebar body, but the rows
  // of the later sections on screen end below it.
  await page.viewport(1280, 480);
  const nav = page.getByRole("navigation", { name: "Releases" });
  page
    .getByRole("heading", { name: "Version 2.13.0" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Version 2.13.0" }))
    .toHaveAttribute("aria-current", "location");
  await expect
    .poll(() => {
      const element = nav.element();
      const box = element.closest(".ui-shell-sidebar-body");
      if (!box) return null;
      const boxRect = box.getBoundingClientRect();
      const rows = { covered: 0, outside: [] as string[] };
      for (const link of element.querySelectorAll("a")) {
        const bar = link.querySelector<HTMLElement>(".ui-toc-link-bar");
        if (!bar) continue;
        // The inline range is where the bar glides to.
        const { style } = bar;
        const start = Number.parseFloat(
          style.getPropertyValue("--nav-bar-start"),
        );
        const end = Number.parseFloat(style.getPropertyValue("--nav-bar-end"));
        const top = Number.parseFloat(
          bar.style.getPropertyValue("--nav-bar-top"),
        );
        const line = Math.min(end, top + bar.offsetHeight);
        if (line - Math.max(start, top) <= 1) continue;
        rows.covered++;
        const rect = link.getBoundingClientRect();
        if (rect.top < boxRect.top || rect.bottom > boxRect.bottom + 1) {
          rows.outside.push(link.textContent ?? "");
        }
      }
      // More than one row, so the range reaches past the current link.
      return rows.covered > 1 ? rows.outside : null;
    })
    .toEqual([]);
});

test("shows the label again when the list goes back to its start", async () => {
  const nav = page.getByRole("navigation", { name: "Releases" });
  const label = nav.getByText("Releases");
  const first = nav.getByRole("link", { name: "Version 2.24.0" });
  const root = document.documentElement;
  window.scrollTo(0, root.scrollHeight - root.clientHeight);
  await expect.element(label).not.toBeInViewport();
  // The first link is current at the top, and the list shows its start with the
  // label above it.
  window.scrollTo(0, 0);
  await expect.element(first).toHaveAttribute("aria-current", "location");
  await expect
    .poll(() => {
      const element = label.element();
      const box = element.closest(".ui-shell-sidebar-body");
      if (!box) return false;
      const boxRect = box.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return rect.top >= boxRect.top && rect.bottom <= boxRect.bottom;
    })
    .toBe(true);
});
