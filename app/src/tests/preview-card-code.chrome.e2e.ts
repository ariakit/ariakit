import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import {
  flushFrames,
  gotoAndSettle,
  waitForIslands,
} from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";

// A card hydrates as it comes near the viewport, and a click before then does
// nothing. Astro removes the ssr attribute of the island once it hydrates.
async function waitForCardHydration(card: Locator) {
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator("astro-island").first()).not.toHaveAttribute("ssr");
}

test("preview card code opens in the code sidebar with a tab for each file", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().includes("/partials/")) return;
    requests.push(request.url());
  });
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "File Tabs", exact: true });
  await waitForCardHydration(card);
  // A row renders no code until the pointer moves over a button that opens the
  // code, so the card loads no file before that. No state shows a request that
  // didn't start, so the wait crosses the frame in which the island commits its
  // hydration and runs its effects, where an eager load would start.
  await flushFrames(page);
  expect(requests).toEqual([]);

  // The code of a gallery tile shows in its own row of the code sidebar.

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    card.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText("export default function Example");
  await expect(
    card.getByRole("button", { name: "Copy index.tsx", exact: true }),
  ).toBeVisible();

  // A pointer over another tab starts to load its file before the click.
  await card.getByRole("tab", { name: "index.server.ts", exact: true }).hover();
  await expect
    .poll(() => requests.some((url) => url.includes("/index.server.ts/")))
    .toBe(true);
  // Another file loads from its partial page when its tab is selected.
  await card.getByRole("tab", { name: "index.server.ts", exact: true }).click();
  await expect(
    card.getByRole("tabpanel", { name: "index.server.ts", exact: true }),
  ).toContainText('import { highlight } from "./highlight.server.ts";');
  await expect(
    card.getByRole("button", { name: "Copy index.server.ts", exact: true }),
  ).toBeVisible();
  // Collapsed code renders only the lines that show, and the rest renders when
  // it expands.
  await expect(
    card.getByRole("tabpanel", { name: "index.server.ts", exact: true }),
  ).not.toContainText("export function load");
  await card
    .getByRole("button", { name: "Show all 54 lines", exact: true })
    .click();
  await expect(
    card.getByRole("tabpanel", { name: "index.server.ts", exact: true }),
  ).toContainText("export function load");

  // The code hides with the sidebar, and the focus in it moves to the button
  // that opens it again.
  await page.keyboard.press("Escape");
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(
    card.getByRole("tab", { name: "index.server.ts", exact: true }),
  ).not.toBeVisible();
  await expect(getCode).toBeFocused();

  // The sidebar opens again on the file that was selected.
  await getCode.click();
  await expect(
    card.getByRole("tab", { name: "index.server.ts", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
});

test("preview card code shows the @ariakit/ui files that the example uses", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "File Tabs", exact: true });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // The example imports the style component from a shown file, not from a
  // private package.
  await expect(
    card.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText('from "./code-block.tsx";');
  // The style recipes go at the top of the style component file.
  await card.getByRole("tab", { name: "code-block.tsx", exact: true }).click();
  await expect(
    card.getByRole("tabpanel", { name: "code-block.tsx", exact: true }),
  ).toContainText('from "./button.tsx";');
  await card.getByRole("button", { name: /^Show all \d+ lines$/ }).click();
  await expect(
    card.getByRole("tabpanel", { name: "code-block.tsx", exact: true }),
  ).toContainText("export const codeBlock = cv(");
  await expect(
    card.getByRole("tabpanel", { name: "code-block.tsx", exact: true }),
  ).toContainText("export function CodeBlock(");
  // One CSS file imports Tailwind CSS and the CSS files of the style recipes.
  await card.getByRole("tab", { name: "index.css", exact: true }).click();
  await expect(
    card.getByRole("tabpanel", { name: "index.css", exact: true }),
  ).toContainText('@import "tailwindcss";');
  await expect(
    card.getByRole("tabpanel", { name: "index.css", exact: true }),
  ).toContainText('@import "./code-block.css";');
});

test("preview card code opens in a dialog outside a gallery", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/components/getting-started/");
  const card = page.getByRole("region", {
    name: "Combobox Group",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  const dialog = page.getByRole("dialog", {
    name: "Combobox Group",
    exact: true,
  });
  await expect(
    dialog.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    dialog.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText("export default function Example");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Combobox Group", exact: true }),
  ).not.toBeVisible();
  await expect(getCode).toBeFocused();
});

test("preview card code shows the files of a Next.js example", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
    exact: true,
  });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // A nested route keeps its folder in the name of its file.
  await card.getByRole("tab", { name: "sent/page.tsx", exact: true }).click();
  await expect(
    card.getByRole("tabpanel", { name: "sent/page.tsx", exact: true }),
  ).toContainText("export default function");
});

test("preview card code keeps the focus in the code when the file arrives", async ({
  page,
}) => {
  // The requests wait until the test lets them go, so the code can take the
  // focus while the file loads.
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/partials/react/previews/code-block/files/**",
    async (route) => {
      await released;
      return route.fallback();
    },
  );
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "Code Block", exact: true });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  const panel = card.getByRole("tabpanel", { name: "index.tsx", exact: true });
  await expect(panel).toHaveAttribute("aria-busy", "true");
  const code = card.getByRole("region", { name: "index.tsx", exact: true });
  await code.focus();
  release();
  await expect(panel).not.toHaveAttribute("aria-busy");
  await expect(code).toContainText("export default function Example");
  await expect(code).toBeFocused();
});

test("preview card code tries a file again after a failed request", async ({
  page,
}) => {
  // The requests fail until the test tries again, as the panel can try once
  // more on its own when the request that the hover started fails first.
  let failing = true;
  await page.route(
    "**/partials/react/previews/code-block/files/**",
    (route) => {
      if (!failing) return route.fallback();
      return route.fulfill({ status: 500 });
    },
  );
  // The examples on this page don't open popups or take the focus, which could
  // close the sidebar or move the card under the pointer while they load.
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "Code Block", exact: true });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  // An alert takes no name from its content.
  await expect(card.getByRole("alert")).toHaveText("Couldn't load index.tsx.");
  failing = false;
  await card.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    card.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText("export default function Example");
  // The button leaves with the failure, and the focus stays in the code.
  await expect(
    card.getByRole("tab", { name: "index.tsx", exact: true }),
  ).toBeFocused();
});

test("preview card code shows when its module loads after a failed request", async ({
  page,
}) => {
  // The code is a module of its own, in dev and in the build. Its request waits
  // until the test lets it fail, so the test sees the sidebar open first.
  let failing = true;
  let fail = () => {};
  const failed = new Promise<void>((resolve) => {
    fail = resolve;
  });
  await page.route("**/preview-card-code.react.*", async (route) => {
    if (!failing) return route.fallback();
    await failed;
    return route.abort();
  });
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "Code Block", exact: true });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  await getCode.click();
  await expect(getCode).toHaveAttribute("aria-pressed", "true");
  fail();
  // The card and its example stay.
  await expect(
    card.getByRole("button", { name: "Reload preview", exact: true }),
  ).toBeVisible();
  failing = false;
  // The next sign of intent loads the module again, and the row shows its code.
  await page.keyboard.press("Escape");
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await getCode.click();
  await expect(
    card.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText("export default function Example");
});

test("preview card code doesn't load a failed file again on its own", async ({
  context,
  page,
}) => {
  let requests = 0;
  await page.route(
    "**/partials/react/previews/code-block/files/**",
    (route) => {
      requests++;
      return route.fulfill({ status: 500 });
    },
  );
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "Code Block", exact: true });
  await waitForCardHydration(card);

  await card.getByRole("button", { name: "Get code", exact: true }).click();
  const tryAgain = card.getByRole("button", { name: "Try again", exact: true });
  await tryAgain.focus();
  const failedRequests = requests;
  // The visitor leaves the browser tab and comes back to it. A headless browser
  // fires no visibilitychange event, so the page fakes one.
  await page.evaluate(() => {
    const setVisibility = (visibility: DocumentVisibilityState) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => visibility,
      });
      window.dispatchEvent(new Event("visibilitychange"));
    };
    setVisibility("hidden");
    setVisibility("visible");
  });
  // The network goes away and comes back.
  await context.setOffline(true);
  await context.setOffline(false);
  // The pointer moves over the tab of the file, which would prefetch it.
  await card.getByRole("tab", { name: "index.tsx", exact: true }).hover();
  // No state shows a request that didn't start. A refetch would start its
  // request right after the event, and TanStack Query would replace the button
  // on a zero-delay timer. The frames let both happen, and let the route
  // handler count the request.
  await flushFrames(page);
  expect(requests).toBe(failedRequests);
  await expect(tryAgain).toBeFocused();
});

// The cards of the rows only get an offset when the code opens, so the examples
// keep their styles. A change of the position of the cards, or a selector that
// ends in a universal selector, styled each example again, about 1,700 more
// elements on this page, which took about 90ms before the first frame.
test("preview card code opens without styling the examples again", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  // The site navigation closes first, so the open styles only main and the
  // table of contents.
  await page
    .getByRole("button", { name: "Toggle navigation", exact: true })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeHidden();
  const card = page.getByRole("region", {
    name: "Progress Tracking",
    exact: true,
  });
  await waitForCardHydration(card);
  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  const count = await largestStyleRecalculation(page, async () => {
    await getCode.click();
    await expect(getCode).toHaveAttribute("aria-pressed", "true");
  });
  expect(count).toBeLessThan(1200);
});

// At 1440px, the theme panel moves the page shell below 80rem, where the code
// sidebar covers the page. A style query of main for that size styled each
// element of the examples that uses a style query again at the click: 854
// elements in about 57ms before the first frame, against 94 without it.
test("the theme panel opens without styling the examples again", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  const count = await largestStyleRecalculation(page, async () => {
    await theme.click();
    await expect(theme).toHaveAttribute("aria-expanded", "true");
  });
  expect(count).toBeLessThan(400);
});

// The code of the rows near a button that someone points at renders before the
// code sidebar opens, so the sidebar slides in with it. Their cells skip it, so
// the browser doesn't style it while the sidebar is closed. Hidden code that
// the browser styled made each change of the theme style about 2,000 more
// elements on a page.
test("preview card code renders hidden only near the button, without styles", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/code-block/");
  const card = page.getByRole("region", { name: "File Tabs", exact: true });
  await waitForCardHydration(card);

  const getCode = card.getByRole("button", { name: "Get code", exact: true });
  const cellsWithCode = page.locator("[data-code-cell]:has([data-code-panel])");
  const root = page.locator("html");
  await page.getByRole("button", { name: "Theme", exact: true }).click();
  await waitForIslands(
    page.getByRole("complementary", { name: "Theme", exact: true }),
  );
  const mode = page.getByRole("radiogroup", { name: "Mode", exact: true });
  const setMode = async (name: string) => {
    await mode.getByRole("radio", { name, exact: true }).click();
    await expect(root).toHaveAttribute("data-theme", name.toLowerCase());
  };
  await setMode("Light");
  const restyled = await largestStyleRecalculation(page, () => setMode("Dark"));
  await expect(cellsWithCode).toHaveCount(0);
  await getCode.hover();
  await expect(card.locator("[data-code-cell]")).toContainText(
    "export default function Example",
  );
  // The rows near the button get their code, and the rows far from it don't.
  const count = await cellsWithCode.count();
  expect(count).toBeLessThanOrEqual(4);
  for (const cell of await cellsWithCode.all()) {
    await expect(cell).toHaveCSS("content-visibility", "hidden");
  }
  const restyledWithCode = await largestStyleRecalculation(page, () =>
    setMode("Light"),
  );
  expect(restyledWithCode).toBeLessThanOrEqual(restyled);
  await getCode.click();
  await expect(
    card.getByRole("tabpanel", { name: "index.tsx", exact: true }),
  ).toContainText("export default function Example");
  // The code goes as the sidebar closes. A pointer that rests over a Get code
  // button after the motion would render the code near it again.
  await page.mouse.move(0, 0);
  await page.keyboard.press("Escape");
  await expect(getCode).toHaveAttribute("aria-pressed", "false");
  await expect(cellsWithCode).toHaveCount(0);
});
