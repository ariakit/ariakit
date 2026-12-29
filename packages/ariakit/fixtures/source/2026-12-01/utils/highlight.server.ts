import type { Root } from "hast";
import { toHtml } from "hast-util-to-html";

/** Returns the HTML of a line of code. */
export function highlight(code: string) {
  const root: Root = {
    type: "root",
    children: [
      {
        type: "element",
        tagName: "code",
        properties: {},
        children: [{ type: "text", value: code }],
      },
    ],
  };
  return toHtml(root);
}
