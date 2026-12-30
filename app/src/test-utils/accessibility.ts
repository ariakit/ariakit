import type { Page } from "@playwright/test";

/**
 * Returns a function that reads the roles and the text of the notes and the
 * complementary landmarks from Chromium's own accessibility tree. The text
 * leaves out the text that the tree ignores, such as in `aria-hidden` icons,
 * and keeps visually hidden text, which screen readers read.
 */
export async function createNoteAccessibilityReader(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Accessibility.enable");
  return async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));
    // An ignored node, such as a plain div, still passes its children on, while
    // text in an aria-hidden subtree is ignored itself.
    const getText = (node: (typeof nodes)[number]): string => {
      if (node.role?.value === "StaticText") {
        return node.ignored ? "" : (node.name?.value ?? "");
      }
      const children = node.childIds?.flatMap((id) => nodeById.get(id) ?? []);
      return children?.map(getText).join(" ") ?? "";
    };
    const roles = new Set(["note", "complementary"]);
    return nodes
      .filter((node) => !node.ignored && roles.has(`${node.role?.value}`))
      .map((node) => ({
        role: node.role?.value,
        text: getText(node).replace(/\s+/g, " ").trim(),
      }));
  };
}
