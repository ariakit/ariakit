import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Waits on a page timer instead of a test runner timer. A page timer scheduled
// earlier with the same delay always runs first, so this can't resolve before a
// pending hideTimeout does.
function waitForPageTimeout(timeout: number) {
  return new Promise((resolve) => setTimeout(resolve, timeout));
}

// https://github.com/ariakit/ariakit/issues/8086
test("show menus by hovering over items without moving focus", async () => {
  const servicesMenu = page.getByRole("menu", { name: "Services" });
  const blogItem = page.getByRole("menuitem", { name: "Blog" });
  const blogMenu = page.getByRole("menu", { name: "Blog" });
  const companyMenu = page.getByRole("menu", { name: "Company" });

  const body = document.body;

  await page.getByRole("menuitem", { name: "Services" }).hover();
  await expect.element(servicesMenu).toBeVisible();
  await expect.element(body).toHaveFocus();

  await blogItem.hover();
  await expect.element(servicesMenu).not.toBeInTheDocument();
  await expect.element(blogMenu).toBeVisible();
  await expect.element(body).toHaveFocus();
  // No observable state tracks the hide that moving off Services schedules, so
  // cross the fixture's 250ms hideTimeout before asserting that the Blog menu
  // stays open while the pointer rests on Blog.
  await waitForPageTimeout(250);
  await expect.element(blogMenu).toBeVisible();

  // hover outside
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await expect.element(blogMenu).not.toBeInTheDocument();
  await expect.element(body).toHaveFocus();

  await page.getByRole("menuitem", { name: "Company" }).hover();
  await expect.element(companyMenu).toBeVisible();
  await expect.element(body).toHaveFocus();

  await page.getByRole("menuitem", { name: "Contact" }).hover();
  await expect.element(companyMenu).not.toBeInTheDocument();
  await expect.element(body).toHaveFocus();

  await blogItem.hover();
  await expect.element(blogMenu).toBeVisible();
  await expect.element(body).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8086
test("show menus by hovering over items and subitems", async () => {
  const servicesMenu = page.getByRole("menu", { name: "Services" });
  const companyItem = page.getByRole("menuitem", { name: "Company" });
  const companyMenu = page.getByRole("menu", { name: "Company" });

  await page.getByRole("menuitem", { name: "Services" }).hover();
  await page.getByRole("menuitem", { name: "Web Development" }).hover();
  await expect.element(servicesMenu).not.toHaveFocus();

  await companyItem.hover();
  await expect.element(companyItem).not.toHaveFocus();
  await expect.element(servicesMenu).not.toBeInTheDocument();
  await expect.element(companyMenu).toBeVisible();
  // No observable state tracks the hide that moving off the Services menu
  // schedules, so cross the fixture's 250ms hideTimeout before asserting that
  // the Company menu stays open while the pointer rests on Company.
  await waitForPageTimeout(250);
  await expect.element(companyMenu).toBeVisible();

  // hover outside
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await new Promise((resolve) => setTimeout(resolve, 750));
  await expect.element(companyMenu).not.toBeInTheDocument();
});

test("show menus by focusing on items", async () => {
  const companyMenu = page.getByRole("menu", { name: "Company" });

  await userEvent.tab();
  await expect
    .element(page.getByRole("menuitem", { name: "Services" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Services" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "Blog" }))
    .toHaveFocus();
  await expect.element(page.getByRole("menu", { name: "Blog" })).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "Company" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Blog" }))
    .not.toBeInTheDocument();
  await expect.element(companyMenu).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "Contact" }))
    .toHaveFocus();
  await expect.element(companyMenu).not.toBeInTheDocument();
});

test("moving between menus with arrow keys after hovering over subitems", async () => {
  await page.getByRole("menuitem", { name: "Blog" }).hover();
  await page.getByRole("menuitem", { name: "Tech" }).hover();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("menu", { name: "Blog" })).toBeVisible();
  await expect
    .element(page.getByRole("menu", { name: "Company" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menuitem", { name: "Company" }))
    .not.toHaveFocus();
});

test("moving between menu items with arrow keys", async () => {
  await page.getByRole("menuitem", { name: "Blog" }).click();
  await expect.element(page.getByRole("menu", { name: "Blog" })).toBeVisible();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Tech" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Business" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Archives" }))
    .toHaveFocus();
});

// Arrowing into the menu records a move on the shared menu store. The menu
// itself unmounts on the way to Contact and comes back with a null active item,
// while that store lives on in the menubar's provider. That stale move and that
// active item are the container-focus request being replayed. Focusing a
// menubar item doesn't record a move, so opening one alone doesn't arm this.
// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus on the menu item when the shared menu is mounted again", async () => {
  const servicesItem = page.getByRole("menuitem", { name: "Services" });
  const menu = page.getByRole("menu", { name: "Services" });

  await userEvent.tab();
  await expect.element(servicesItem).toHaveFocus();
  await expect.element(menu).toBeVisible();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Web Development" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("menuitem", { name: "Contact" }))
    .toHaveFocus();
  await expect.element(menu).not.toBeInTheDocument();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(menu).toBeVisible();
  await expect.element(servicesItem).toHaveFocus();
});
