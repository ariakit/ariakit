import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import type { ComponentProps, FocusEvent, KeyboardEvent } from "react";
import { forwardRef, useState } from "react";

const CustomCheckbox = forwardRef<HTMLInputElement, ComponentProps<"input">>(
  function CustomCheckbox(props, ref) {
    return <input ref={ref} {...props} type="checkbox" />;
  },
);

// Moves the focus around at the ends of the group with Tab and Shift+Tab, as
// the focus scopes of other libraries do. Like them, it reads the tab order
// when the key is pressed.
function FocusLoop(props: ComponentProps<"div">) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const buttons = event.currentTarget.querySelectorAll("button");
    const tabbables = Array.from(buttons).filter(
      (element) => element.tabIndex >= 0,
    );
    const first = tabbables[0];
    const last = tabbables.at(-1);
    if (!first) return;
    if (!last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return <div role="group" {...props} onKeyDown={onKeyDown} />;
}

const textStyles = ["Bold", "Italic", "Underline"];

// Keeps one tab stop in the group, on the focused button, and moves it back to
// the first button when the focus leaves the group, as toolbars with a roving
// tab index do.
function TextStyleToolbar() {
  const [active, setActive] = useState(textStyles[0]);
  const onBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setActive(textStyles[0]);
  };
  return (
    <div
      role="group"
      aria-label="Text style"
      className="flex gap-2"
      onBlurCapture={onBlurCapture}
    >
      {textStyles.map((textStyle) => (
        <Ariakit.Button
          key={textStyle}
          {...button.jsx()}
          tabIndex={active === textStyle ? 0 : -1}
          onFocus={() => setActive(textStyle)}
        >
          {textStyle}
        </Ariakit.Button>
      ))}
    </div>
  );
}

export default function Example() {
  const [checked, setChecked] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Ariakit.Button>Button</Ariakit.Button>
      <label>
        <Ariakit.Checkbox
          checked={checked}
          onChange={() => setChecked((c) => !c)}
        />{" "}
        Checkbox
      </label>
      <Ariakit.RadioProvider>
        <label>
          <Ariakit.Radio value="a" /> Radio A
        </label>
        <label>
          <Ariakit.Radio value="b" /> Radio B
        </label>
      </Ariakit.RadioProvider>
      <Ariakit.Button render={<input type="submit" value="Submit" />} />
      <label>
        <Ariakit.Checkbox
          checked={checked}
          onChange={() => setChecked((c) => !c)}
          render={<CustomCheckbox />}
        />{" "}
        Wrapped
      </label>
      <TextStyleToolbar />
      <Ariakit.Button {...button.jsx()}>Apply styles</Ariakit.Button>
      <FocusLoop aria-label="History" className="flex gap-2">
        <Ariakit.Button {...button.jsx()}>Undo</Ariakit.Button>
        <Ariakit.Button {...button.jsx()}>Redo</Ariakit.Button>
        <Ariakit.Button {...button.jsx()}>Clear history</Ariakit.Button>
      </FocusLoop>
    </div>
  );
}
