import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import type { ComponentPropsWithoutRef } from "react";
import { forwardRef, useState } from "react";

interface StatusButtonProps extends ComponentPropsWithoutRef<"button"> {
  "data-focus-visible"?: boolean;
}

// Reads the attribute from the props, as a component in the render prop can do.
const StatusButton = forwardRef<HTMLButtonElement, StatusButtonProps>(
  function StatusButton(props, ref) {
    return (
      <button {...props} ref={ref}>
        {props["data-focus-visible"] ? "Focused by keyboard" : "Not focused"}
      </button>
    );
  },
);

export default function Example() {
  const [linkDisabled, setLinkDisabled] = useState(false);
  const [focusable, setFocusable] = useState(true);
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <Ariakit.Focusable role="group" aria-label="Project card" className="p-4">
        <Ariakit.Button {...button.jsx()}>Open project</Ariakit.Button>
      </Ariakit.Focusable>
      <Ariakit.Button {...button.jsx()} render={<StatusButton />} />
      <Ariakit.Focusable
        disabled={linkDisabled}
        onClick={() => setLinkDisabled(true)}
        render={<a href="#archive" />}
      >
        Archive project
      </Ariakit.Focusable>
      <Ariakit.Button
        {...button.jsx()}
        focusable={focusable}
        onClick={() => setFocusable(false)}
      >
        Leave project
      </Ariakit.Button>
    </div>
  );
}
