import type { Page } from "@playwright/test";

interface SquaresBox {
  /** The left edge of the squares at the start of the box, in LTR. */
  left: number;
  /** The right edge of the squares at the end of the box, in LTR. */
  right: number;
}

// Returns, for each element that matches the selector, the extent of the
// squares that its ::before and ::after paint. The squares stick to the edges
// of the screen, and no DOM API returns the box of a pseudo-element, so the
// boxes come from the layout in Chrome through the DevTools protocol.
export async function getBoundingBoxSquares(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", {
      nodeId: root.nodeId,
      selector,
    });
    const getEdges = async (backendNodeId?: number) => {
      if (backendNodeId == null) throw new Error("The box has no squares");
      const { model } = await cdp.send("DOM.getBoxModel", { backendNodeId });
      const xs = model.border.filter((_, index) => index % 2 === 0);
      return { left: Math.min(...xs), right: Math.max(...xs) };
    };
    const boxes: SquaresBox[] = [];
    for (const nodeId of nodeIds) {
      const { node } = await cdp.send("DOM.describeNode", { nodeId, depth: 1 });
      const pseudos = node.pseudoElements ?? [];
      const before = pseudos.find((pseudo) => pseudo.pseudoType === "before");
      const after = pseudos.find((pseudo) => pseudo.pseudoType === "after");
      const start = await getEdges(before?.backendNodeId);
      const end = await getEdges(after?.backendNodeId);
      boxes.push({ left: start.left, right: end.right });
    }
    return boxes;
  } finally {
    await cdp.detach();
  }
}
