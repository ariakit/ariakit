import { Portal } from "@ariakit/react";
import { useState } from "react";

export default function Example() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [mounted, setMounted] = useState(true);
  return (
    <>
      <button tabIndex={0} ref={setAnchor}>
        Before portal
      </button>
      <button tabIndex={0}>After portal</button>
      <button tabIndex={0} onClick={() => setMounted(false)}>
        Remove portal
      </button>
      {mounted && (
        <Portal id="panel" preserveTabOrder preserveTabOrderAnchor={anchor}>
          <button tabIndex={0}>First control</button>
          <button tabIndex={0}>Last control</button>
        </Portal>
      )}
    </>
  );
}
