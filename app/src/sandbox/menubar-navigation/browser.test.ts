import { expect, test } from "vitest";
import { page, userEvent, server } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

function pressTab(shift = false) {
  // Safari uses Option+Tab when full keyboard access is disabled.
  if (server.browser === "webkit") {
    return userEvent.keyboard(
      shift ? "{Alt>}{Shift>}{Tab}{/Shift}{/Alt}" : "{Alt>}{Tab}{/Alt}",
    );
  }
  return userEvent.tab({ shift });
}

// Waits on a page timer instead of a test runner timer. A page timer scheduled
// earlier with the same delay always runs first, so this can't resolve before a
// pending hideTimeout does.
function waitForPageTimeout(timeout: number) {
  return new Promise((resolve) => setTimeout(resolve, timeout));
}

// https://github.com/ariakit/ariakit/issues/8086
test("keep the next menu open after crossing the gap between items", async () => {
  const servicesItem = page.getByRole("menuitem", { name: "Services" });
  const blogItem = page.getByRole("menuitem", { name: "Blog" });

  await servicesItem.hover();
  await expect
    .element(page.getByRole("menu", { name: "Services" }))
    .toBeVisible();
  const services = servicesItem.element().getBoundingClientRect();
  const blog = blogItem.element().getBoundingClientRect();
  // Stopping in the gap between the items schedules the hide while Services
  // still owns the shared menu, before Blog takes it over.
  const gapX = (services.x + services.width + blog.x) / 2;
  await userEvent.pointer({ coords: { x: gapX, y: blog.y + blog.height / 2 } });
  await blogItem.hover();
  await expect.element(page.getByRole("menu", { name: "Blog" })).toBeVisible();
  // No observable state tracks the hide that stopping in the gap schedules, so
  // cross the fixture's 250ms hideTimeout before asserting that the Blog menu
  // stays open while the pointer rests on Blog.
  await waitForPageTimeout(250);
  await expect.element(page.getByRole("menu", { name: "Blog" })).toBeVisible();
});

test("show menus by tabbing through items", async () => {
  const servicesItem = page.getByRole("menuitem", { name: "Services" });
  const blogItem = page.getByRole("menuitem", { name: "Blog" });
  const blogMenu = page.getByRole("menu", { name: "Blog" });
  const techItem = page.getByRole("menuitem", { name: "Tech" });
  const companyItem = page.getByRole("menuitem", { name: "Company" });
  const companyMenu = page.getByRole("menu", { name: "Company" });

  await pressTab();
  await expect.element(servicesItem).toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Services" }))
    .toBeVisible();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Web Development" }))
    .toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Mobile Development" }))
    .toHaveFocus();
  await pressTab();
  await expect.element(blogItem).toHaveFocus();
  await expect.element(blogMenu).toBeVisible();
  await pressTab();
  await expect.element(techItem).toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Business" }))
    .toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Archives" }))
    .toHaveFocus();
  await pressTab();
  await expect.element(companyItem).toHaveFocus();
  await expect.element(blogMenu).not.toBeInTheDocument();
  await expect.element(companyMenu).toBeVisible();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "About Us" }))
    .toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "HR" }))
    .toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Finance" }))
    .toHaveFocus();
  await pressTab();
  await expect
    .element(page.getByRole("menuitem", { name: "Contact" }))
    .toHaveFocus();
  await expect.element(companyMenu).not.toBeInTheDocument();
  await pressTab(true);
  await expect.element(companyItem).toHaveFocus();
  await expect.element(companyMenu).toBeVisible();
  await pressTab(true);
  await expect.element(blogItem).toHaveFocus();
  await expect.element(companyMenu).not.toBeInTheDocument();
  await expect.element(blogMenu).toBeVisible();
  await pressTab();
  await expect.element(techItem).toHaveFocus();
  await pressTab(true);
  await expect.element(blogItem).toHaveFocus();
  await expect.element(blogMenu).toBeVisible();
  await pressTab(true);
  await expect.element(servicesItem).toHaveFocus();
  await expect.element(blogMenu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menu", { name: "Services" }))
    .toBeVisible();
});

test("click on menuitem links", async () => {
  const servicesItem = page.getByRole("menuitem", { name: "Services" });
  const menu = page.getByRole("menu", { name: "Services" });
  const contactItem = page.getByRole("menuitem", { name: "Contact" });

  await servicesItem.hover();
  await expect.element(menu).toBeVisible();
  await servicesItem.click();
  await expect.poll(() => location.hash).toBe("#/services");
  await expect.element(menu).toBeVisible();

  await contactItem.click();
  contactItem.element().focus();
  await expect.poll(() => location.hash).toBe("#/contact");
  await expect.element(menu).not.toBeInTheDocument();

  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{Enter}");

  await expect.poll(() => location.hash).toBe("#/services");
  await expect.element(menu).toBeVisible();

  if (server.browser !== "firefox") {
    await expect
      .element(page.getByRole("menuitem", { name: "Web Development" }))
      .toHaveFocus();
  }

  await userEvent.keyboard("{Escape}");
  await expect.element(servicesItem).toHaveFocus();
  // Services becomes focus-visible on the next frame, and its onFocusVisible
  // shows the menu again.
  await expect
    .element(servicesItem)
    .toHaveAttribute("data-focus-visible", "true");
  // The menu hides again two frames after Escape, and no state tracks that
  // pending hide. An Enter before that frame lands on the reopened menu.
  await flushFrames(1);
  await expect.element(menu).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(servicesItem).toHaveFocus();
});
