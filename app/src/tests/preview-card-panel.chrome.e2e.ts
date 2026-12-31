/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { getExamplePrompt } from "#app/lib/example-prompt.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";
import { waitForScripts } from "./account.e2e-helper.ts";
import {
  getBackButton,
  getCard,
  getCode,
  getCodeButton,
  getCommand,
  getCommandPart,
  leaveAndReturn,
  openCode,
  routeAccess,
  routeNames,
} from "./preview-card-panel.e2e-helper.ts";
import { waitForShownFrame } from "./preview-cards.e2e-helper.ts";

const codeFiles = "**/partials/react/previews/navigation/*/";
const newExampleNote =
  "Your agent and the command line get this example with the next release.";

// The panel shows the command and the code in Code Block.
test.skip(...withoutPlus);

// Most of these tests are about what a person with Ariakit Plus sees.
test.beforeEach(({ page }) => routeAccess(page, "plus"));

test("the panel shows the code of the entry file and copies it", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().includes("/partials/")) return;
    requests.push(request.url());
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  // No state shows a request that didn't start, so the wait crosses the frame
  // in which the island runs its effects, where an eager load would start.
  await flushFrames(page);
  expect(requests).toEqual([]);

  await openCode(card);
  // The components are in a folder next to the example.
  await expect(getCode(card)).toContainText('from "./ui/nav.tsx";');
  expect(requests).toHaveLength(1);
  await card.getByRole("button", { name: "Copy code" }).click();
  await expect(card.getByRole("button", { name: "Copied" })).toBeVisible();
  // All lines of the file, without an empty one at the end.
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^import [\s\S]+\n\}$/);
});

test("Copy prompt copies the prompt and opens the panel", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  const copied = card.getByRole("button", { name: "Copied" });
  await copyPrompt.click();
  // The focus stays on the button in the bar, which now goes back.
  await expect(getBackButton(card)).toBeFocused();
  // The button in the panel shows the result, and only that one.
  await expect(copied).toBeVisible();
  await expect(copied).toHaveCount(1);
  await expect(
    card.getByRole("status").filter({ hasText: "Prompt copied" }),
  ).toBeAttached();
  await expect(getCommand(card)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    getExamplePrompt({
      title: "Side Sheet",
      name: "dialog/side-sheet",
      site: page.url(),
    }),
  );
  await expect(copied).toHaveCount(0);
  await expect(copyPrompt).toBeVisible();
  // Nothing of the icon that flew between the buttons is left.
  await expect(card.locator("[style*='offset-path']")).toHaveCount(0);
});

for (const access of ["signedOut", "none"] as const) {
  test(`the panel offers Ariakit Plus in place of the prompt: ${access}`, async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await routeAccess(page, access);
    await gotoAndSettle(page, "/react/recipes/dialog/");
    await page.evaluate(() => navigator.clipboard.writeText("Before"));
    const card = await getCard(page, "Side Sheet");
    await card.getByRole("button", { name: "Copy prompt" }).click();
    const offer = card.getByRole("link", { name: "Get Ariakit Plus" });
    await expect(offer).toHaveAttribute("href", "/plus/checkout/");
    const signIn = card.getByRole("link", { name: "Sign in" });
    if (access === "signedOut") {
      await expect(signIn).toHaveAttribute(
        "href",
        "/sign-in/?next=%2Freact%2Frecipes%2Fdialog%2F%23side-sheet",
      );
    } else {
      await expect(signIn).toHaveCount(0);
    }
    await expect(card.getByRole("button", { name: "Copy prompt" })).toHaveCount(
      0,
    );
    // The command and the code are free.
    await expect(getCommand(card)).toBeVisible();
    await expect(getCode(card)).toContainText("export default");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Before",
    );
  });
}

for (const { access, copied } of [
  { access: "signedOut", copied: "Before" },
  { access: "plus", copied: /^Use the Ariakit example "Side Sheet"/ },
] as const) {
  test(`a press waits to know if the person can copy the prompt: ${access}`, async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    await page.route("**/api/plus/access", async (route) => {
      await released;
      return route.fulfill({ json: { access } });
    });
    await gotoAndSettle(page, "/react/recipes/dialog/");
    await page.evaluate(() => navigator.clipboard.writeText("Before"));
    const card = await getCard(page, "Side Sheet");
    await card.getByRole("button", { name: "Copy prompt" }).click();
    await expect(getBackButton(card)).toBeVisible();
    release();
    if (access === "plus") {
      // The result shows only for a moment, so nothing comes before this wait.
      await expect(card.getByRole("button", { name: "Copied" })).toBeVisible();
    }
    await expect(getCommand(card)).toBeVisible();
    await expect(
      card.getByRole("link", { name: "Get Ariakit Plus" }),
    ).toHaveCount(access === "plus" ? 0 : 1);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
      typeof copied === "string" ? copied : expect.stringMatching(copied),
    );
  });
}

test("a slow access doesn't hold the panel", async ({ page }) => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/plus/access", async (route) => {
    await released;
    return route.fulfill({ json: { access: "none" } });
  });
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  await openCode(card);
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeVisible();
  release();
  await expect(
    card.getByRole("link", { name: "Get Ariakit Plus" }),
  ).toBeVisible();
  await expect(card.getByRole("button", { name: "Copy prompt" })).toHaveCount(
    0,
  );
  await expect(getCode(card)).toBeInViewport();
});

test("the panel has the prompt when the access doesn't load", async ({
  page,
}) => {
  await page.route("**/api/plus/access", (route) =>
    route.fulfill({ status: 500 }),
  );
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  await getCodeButton(card).click();
  // Until the old label in the bar leaves, the bar also has this name.
  await expect(getBackButton(card)).toBeVisible();
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeVisible();
  await expect(
    card.getByRole("link", { name: "Get Ariakit Plus" }),
  ).toHaveCount(0);
});

test("the server says that a visitor is signed out", async ({ request }) => {
  const response = await request.get("/api/plus/access");
  expect(await response.json()).toEqual({ access: "signedOut" });
  expect(response.headers()["cache-control"]).toBe("private, no-store");
});

test("the panel has the command and a link to the setup", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoAndSettle(page, "/react/recipes/dialog/");
  const card = await getCard(page, "Side Sheet");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  const commandPart = getCommandPart(card);
  await commandPart.getByRole("button", { name: "Copy command" }).click();
  await expect(
    commandPart.getByRole("button", { name: "Copied" }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "npx ariakit@latest add dialog/side-sheet",
  );
  await card.getByRole("link", { name: "Set up the server" }).click();
  await expect(page).toHaveURL(/\/components\/cli\/#mcp-server$/);
  await expect(
    page.getByRole("heading", { name: "MCP server", exact: true }),
  ).toBeInViewport();
});

test("the buttons that copy the command and the code are the same", async ({
  page,
}) => {
  // The parts of the panel are below each other in a narrow card.
  await page.setViewportSize({ width: 1000, height: 720 });
  await gotoAndSettle(page, "/react/recipes/badge/");
  const card = await getCard(page, "Badge");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  // The button waits for the code. The panel loads first, so the wait uses the
  // test budget.
  await getCode(card).waitFor();
  await expect(getCode(card)).toContainText("export default");
  const getLook = (button: Locator) =>
    button.evaluate((element) => {
      const { x, width, height } = element.getBoundingClientRect();
      const { borderRadius } = getComputedStyle(element);
      return { x, width, height, borderRadius };
    });
  const look = await getLook(
    getCommandPart(card).getByRole("button", { name: "Copy command" }),
  );
  // The panel is square, and its buttons are not.
  expect(Number.parseFloat(look.borderRadius)).toBeGreaterThan(5);
  expect(
    await getLook(card.getByRole("button", { name: "Copy code" })),
  ).toEqual(look);
});

test("the panel says when an example comes with the next release", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await routeNames(page, { navigation: "add" });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Compact Rows");
  await page.evaluate(() => navigator.clipboard.writeText("Before"));
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  // The pointer over the button loads the names before the click.
  const response = page.waitForResponse("**/api/cli/v1/names");
  await copyPrompt.hover();
  await response;
  // The page reads the answer after the response, which no state reports.
  await flushFrames(page);
  await copyPrompt.click();
  await expect(card.getByText(newExampleNote)).toBeVisible();
  await expect(copyPrompt).toHaveCount(0);
  await expect(getCommand(card)).toHaveCount(0);
  await expect(getCode(card)).toContainText("export default");
  // No agent can read the example yet, so there is no prompt to copy.
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Before",
  );
  await page.keyboard.press("Escape");
  await expect(copyPrompt).toBeFocused();
});

test("a press waits to know if the last release has the example", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/cli/v1/names", async (route) => {
    await released;
    const names = { navigation: "add" };
    return route.fulfill({ json: { version: "1", commit: null, names } });
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Compact Rows");
  await page.evaluate(() => navigator.clipboard.writeText("Before"));
  const access = page.waitForResponse("**/api/plus/access");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  await access;
  // Without the wait, the copy would follow the access, which no state reports.
  await flushFrames(page);
  release();
  await expect(card.getByText(newExampleNote)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Before",
  );
});

// In a card of a full row, the code has a column of its own beside the row that
// stays.
for (const name of ["Compact Rows", "Section Tabs on a Divider"]) {
  for (const start of ["Copy prompt", "Code"]) {
    test(`the panel of ${name} stays in place when the names come after ${start} opened it`, async ({
      page,
    }) => {
      const { promise: released, resolve: release } =
        Promise.withResolvers<void>();
      await page.route("**/api/cli/v1/names", async (route) => {
        await released;
        const names = { navigation: "add" };
        return route.fulfill({ json: { version: "1", commit: null, names } });
      });
      await page.setViewportSize({ width: 1440, height: 900 });
      await gotoAndSettle(page, "/react/recipes/navigation/");
      const card = await getCard(page, name);
      await card
        .getByRole("button", { name: start, exact: true })
        .press("Enter");
      await expect(getCommand(card)).toBeAttached();
      await expect(getCode(card)).toContainText("export default");
      release();
      // The last release doesn't have the example, so its prompt and its
      // command go away.
      const note = card.getByText(newExampleNote);
      await expect(note).toBeAttached();
      await expect(getCommand(card)).toHaveCount(0);
      await expect(
        card.getByRole("heading", { name: "Code", exact: true }),
      ).toBeInViewport({ ratio: 1 });
      if (start === "Copy prompt" || name === "Section Tabs on a Divider") {
        await expect(note).toBeInViewport({ ratio: 1 });
      }
      // The focus is still in the card, so Escape goes back to the preview.
      await page.keyboard.press("Escape");
      await expect(getCode(card)).toHaveCount(0);
      await expect(
        card.getByRole("button", { name: start, exact: true }),
      ).toBeFocused();
    });
  }
}

test("the panel has no command for an example that the CLI can't add", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = await getCard(page, "Tabs with the Next.js App Router");
  await openCode(card);
  // The layout of the pages shows more of the example than its page.
  await expect(getCode(card)).toContainText("<FileTabs>");
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeVisible();
  await expect(getCommand(card)).toHaveCount(0);
});

test("the last release decides if the panel has the command", async ({
  page,
}) => {
  await routeNames(page, { navigation: "read" });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await openCode(card);
  await expect(getCommand(card)).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeVisible();
});

test("the panel has the prompt and the command without the names", async ({
  page,
}) => {
  await routeNames(page, null);
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  const response = page.waitForResponse("**/api/cli/v1/names");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  await expect(getCode(card)).toContainText("export default");
  await response;
  // The failed answer changes nothing in the panel, so no state reports it.
  await flushFrames(page);
  await expect(getCommand(card)).toBeVisible();
  await expect(card.getByText(newExampleNote)).toHaveCount(0);
});

test("the panel keeps the focus in the code when it arrives", async ({
  page,
}) => {
  // The request waits until the test lets it go, so the code can take the focus
  // while it loads.
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(codeFiles, async (route) => {
    await released;
    return route.fallback();
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await getCodeButton(card).click();
  const code = getCode(card);
  await expect(code).toHaveAttribute("aria-busy", "true");
  await code.focus();
  release();
  await expect(code).toContainText("export default function Example");
  await expect(code).not.toHaveAttribute("aria-busy");
  await expect(code).toBeFocused();
});

test("the panel tries the code again after a failed request", async ({
  page,
}) => {
  let failing = true;
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(codeFiles, async (route) => {
    await released;
    if (!failing) return route.fallback();
    return route.fulfill({ status: 500 });
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await getCodeButton(card).click();
  await getCode(card).focus();
  release();
  // An alert takes no name from its content.
  await expect(card.getByRole("alert")).toHaveText("Couldn't load the code.");
  // The failure takes the focus from the code, also when it fails again, so
  // Escape still reaches the card.
  const failure = card.getByRole("group", { name: "Code", exact: true });
  const tryAgain = card.getByRole("button", { name: "Try again" });
  await expect(failure).toBeFocused();
  await tryAgain.click();
  await expect(failure).toBeFocused();
  failing = false;
  await tryAgain.click();
  await expect(getCode(card)).toContainText("export default function Example");
  // The button goes with the failure, and the focus goes to the code.
  await expect(getCode(card)).toBeFocused();
});

// A checkout can have no Plus example, so the test answers in place of the
// server.
for (const { error, status, text, links } of [
  {
    error: "signedOut",
    status: 401,
    text: "This code comes with Ariakit Plus.",
    links: ["Get Ariakit Plus", "Sign in"],
  },
  {
    error: "plus",
    status: 403,
    text: "This code comes with Ariakit Plus.",
    links: ["Get Ariakit Plus"],
  },
  {
    error: "unsaved",
    status: 404,
    text: "This code shows here after the next release.",
    links: [],
  },
]) {
  test(`the panel says why the server keeps the code: ${error}`, async ({
    page,
  }) => {
    await page.route(codeFiles, (route) =>
      route.fulfill({ status, json: { error } }),
    );
    await gotoAndSettle(page, "/react/recipes/navigation/");
    const card = await getCard(page, "Navigation");
    await getCodeButton(card).click();
    const reason = card.getByRole("status").filter({ hasText: text });
    await expect(reason).toBeVisible();
    await expect(reason.locator("..").getByRole("link")).toHaveText(links);
    // Nothing failed, so another try would give the same answer.
    await expect(card.getByRole("alert")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Try again" })).toHaveCount(
      0,
    );
    await page.keyboard.press("Escape");
    await expect(reason).toHaveCount(0);
    await expect(getCodeButton(card)).toBeFocused();
  });
}

test("a sign-in from the panel goes back to the card", async ({ page }) => {
  await page.route(codeFiles, (route) =>
    route.fulfill({ status: 401, json: { error: "signedOut" } }),
  );
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await getCodeButton(card).click();
  const signIn = card.getByRole("link", { name: "Sign in" });
  await expect(signIn).toHaveAttribute(
    "href",
    "/sign-in/?next=%2Freact%2Frecipes%2Fnavigation%2F%23navigation",
  );
  // A person who does not sign in goes back to the page of the card.
  await signIn.click();
  const backToSite = page.getByRole("link", { name: "Back to site" });
  await expect(backToSite).toBeVisible();
  await waitForScripts(page);
  await expect(backToSite).toHaveAttribute(
    "href",
    "/react/recipes/navigation/",
  );
});

test("the panel leads a visitor to the sign-in and back", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await routeAccess(page, "signedOut");
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  await card.getByRole("link", { name: "Sign in" }).click();
  const backToSite = page.getByRole("link", { name: "Back to site" });
  await expect(backToSite).toBeVisible();
  await waitForScripts(page);
  await expect(backToSite).toHaveAttribute(
    "href",
    "/react/recipes/navigation/",
  );
});

test("the server sends no Plus code to a person who is signed out", async ({
  request,
}) => {
  const response = await request.get("/api/plus/code?name=code-block");
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ error: "signedOut" });
});

test("the panel doesn't load failed code again on its own", async ({
  context,
  page,
}) => {
  let requests = 0;
  await page.route(codeFiles, (route) => {
    requests++;
    return route.fulfill({ status: 500 });
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  await getCodeButton(card).click();
  const tryAgain = card.getByRole("button", { name: "Try again" });
  await tryAgain.focus();
  const failedRequests = requests;
  await leaveAndReturn(page);
  // The network goes away and comes back.
  await context.setOffline(true);
  await context.setOffline(false);
  // The pointer goes over the buttons that load the panel before it opens.
  await getBackButton(card).hover();
  await getCodeButton(card).hover();
  // No state shows a request that didn't start. A refetch would start its
  // request right after the event, and TanStack Query would replace the button
  // on a zero-delay timer. The frames let both happen, and let the route
  // handler count the request.
  await flushFrames(page);
  expect(requests).toBe(failedRequests);
  await expect(tryAgain).toBeFocused();
});

test("the card stays when the panel can't load, and the next press tries again", async ({
  page,
}) => {
  // The panel is a module of its own, in dev and in the build. Its request
  // waits until the test lets it fail, so the test sees the press first.
  let failing = true;
  const { promise: failed, resolve: fail } = Promise.withResolvers<void>();
  await page.route("**/preview-card-panel.react.*", async (route) => {
    if (!failing) return route.fallback();
    await failed;
    return route.abort();
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  const codeButton = getCodeButton(card);
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  fail();
  await expect(codeButton).toHaveAttribute("aria-pressed", "false");
  // The panel can't show the result of a copy, so the bar does.
  const status = card.getByRole("status");
  await expect(status).toHaveText("");
  await card.getByRole("button", { name: "Copy prompt" }).click();
  await expect(
    card.getByRole("button", { name: /Copied|Couldn't copy/ }),
  ).toBeVisible();
  await expect(status).toHaveText(/^(Prompt copied|Couldn't copy the prompt)$/);
  // The result shows for a moment, as in the panel.
  await expect(card.getByRole("button", { name: "Copy prompt" })).toBeVisible();
  await expect(status).toHaveText("");
  failing = false;
  await openCode(card);
});

test("the browser buttons of a card go back to the preview", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const title = "Tabs with the Next.js App Router";
  const card = await getCard(page, title);
  // A click on a tab link before Next.js hydrates the tabs loads a new
  // document. The card shows the frame after its load event, which in practice
  // comes after hydration.
  const iframe = await waitForShownFrame(page, title);
  const address = card.getByRole("textbox", { name: "Address" });
  await iframe.contentFrame().getByRole("tab", { name: "styles.css" }).click();
  await expect(address).toHaveValue("/tabs/nextjs/styles");

  await openCode(card);
  await card.getByRole("button", { name: "Back" }).click();
  await expect(getCode(card)).toHaveCount(0);
  await expect(address).toHaveValue("/tabs/nextjs");

  await openCode(card);
  await card.getByRole("button", { name: "Forward" }).click();
  await expect(getCode(card)).toHaveCount(0);
  await expect(address).toHaveValue("/tabs/nextjs/styles");

  await openCode(card);
  await card.getByRole("button", { name: "Reload", exact: true }).click();
  await expect(getCode(card)).toHaveCount(0);
});

test("a press doesn't open the panel after the person took it back", async ({
  page,
}) => {
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/preview-card-panel.react.*", async (route) => {
    await released;
    return route.fallback();
  });
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Navigation");
  const codeButton = getCodeButton(card);
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "false");
  await codeButton.click();
  await expect(codeButton).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(codeButton).toHaveAttribute("aria-pressed", "false");

  // A panel that the person still wants doesn't take the focus from the place
  // where they are by then.
  await card.getByRole("button", { name: "Copy prompt" }).click();
  await expect(getBackButton(card)).toBeVisible();
  const otherButton = getCodeButton(await getCard(page, "Custom Current Link"));
  await otherButton.focus();
  // The result of the copy waits for the panel, also for longer than it shows,
  // which no other state tracks.
  await page.waitForTimeout(2100);
  release();
  await expect(
    card.getByRole("button", { name: /Copied|Couldn't copy/ }),
  ).toBeVisible();
  await expect(getCommand(card)).toBeVisible();
  await expect(otherButton).toBeFocused();
});

// The preview only hides under the panel, so the page doesn't style the
// examples of the other cards again.
test("the panel opens without styling the other examples", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/navigation/");
  const card = await getCard(page, "Progress Tracking");
  const count = await largestStyleRecalculation(page, async () => {
    await openCode(card);
  });
  expect(count).toBeLessThan(1200);
});
