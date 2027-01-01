import { Toolbar, ToolbarItem, ToolbarSeparator } from "@ariakit/react";
import {
  button,
  buttonGroup,
  buttonSeparator,
} from "@ariakit/ui/styles/button";

export default function Example() {
  return (
    <Toolbar
      aria-label="Editing"
      {...buttonGroup.jsx({
        $joined: false,
        $lighten: true,
        $border: true,
        className: "max-w-full flex-wrap",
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
