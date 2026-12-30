import { Portal } from "@ariakit/react";
import { useState } from "react";

export default function Example() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [mounted, setMounted] = useState(true);
  return (
    <>
      <button ref={setAnchor}>Before portal</button>
      <button>After portal</button>
      <button onClick={() => setMounted(false)}>Remove portal</button>
      {mounted && (
        <Portal id="panel" preserveTabOrder preserveTabOrderAnchor={anchor}>
          <button>First control</button>
          <button>Last control</button>
        </Portal>
      )}
    </>
  );
}
