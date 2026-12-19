import { highlight } from "@ariakit/ui/utils/highlight.server";

const source = `import { useState } from "react";

export function Disclosure({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {title}
      </button>
      {open && <div>{children}</div>}
    </section>
  );
}`;

export function load() {
  return {
    code: highlight(source, "tsx", {
      // A string marks every match. A tuple selects occurrences, here the
      // second and fourth "open". A single mark can span multiple tokens.
      lines: [4],
      words: ["section", ["open", 1, 3], "() => setOpen(!open)"],
    }),
  };
}
