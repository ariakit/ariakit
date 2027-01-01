import { Button, Portal } from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { useState } from "react";

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => setOpen(!open)}
        {...button.jsx({ $lightnessPush: true, className: "min-w-38" })}
      >
        {open ? "Hide message" : "Show message"}
      </Button>
      <Portal
        preserveTabOrder
        role="status"
        className="fixed inset-e-4 bottom-4 z-50 max-w-[calc(100vw-2rem)]"
      >
        {open && (
          <Frame
            $layer
            $lighten
            $border
            $rounded="xl"
            $p={4}
            className="shadow-lg"
          >
            This message is at the end of the page.{" "}
            <Link href="https://react.dev/reference/react-dom/createPortal">
              About portals
            </Link>
          </Frame>
        )}
      </Portal>
    </>
  );
}
