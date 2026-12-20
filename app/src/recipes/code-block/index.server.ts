import { highlight } from "@ariakit/ui/utils/highlight.server";

const source = `import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}`;

/**
 * Highlights the code on the server or at build time so the browser gets HTML
 * and plain text to copy without downloading Shiki.
 */
export function load() {
  return { code: highlight(source, "tsx") };
}
