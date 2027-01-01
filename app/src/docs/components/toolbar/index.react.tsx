import { Toolbar, ToolbarItem, ToolbarSeparator } from "@ariakit/react";
import { button, buttonSeparator } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";

export default function Example() {
  return (
    <Toolbar
      aria-label="Editing"
      {...frame.jsx({
        $lighten: true,
        $rounded: "xl",
        $border: true,
        $p: 1,
        $gap: true,
        className: "flex flex-wrap",
      })}
    >
      <ToolbarItem {...button.jsx({ $size: "sm" })}>Undo</ToolbarItem>
      <ToolbarItem disabled {...button.jsx({ $size: "sm" })}>
        Redo
      </ToolbarItem>
      <ToolbarSeparator {...buttonSeparator.jsx()} />
      <ToolbarItem {...button.jsx({ $size: "sm" })}>Copy</ToolbarItem>
      <ToolbarItem {...button.jsx({ $size: "sm" })}>Paste</ToolbarItem>
    </Toolbar>
  );
}
