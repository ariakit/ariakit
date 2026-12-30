import * as Ariakit from "@ariakit/solid";
import { bold, italic, redo, underline, undo } from "./icons.solid.tsx";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.Toolbar class="toolbar">
      <Ariakit.ToolbarItem class="button secondary">
        {undo()}
        Undo
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem class="button secondary" disabled>
        {redo()}
        Redo
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarSeparator class="separator" />
      <Ariakit.ToolbarItem class="button secondary">
        {bold()}
        Bold
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem class="button secondary">
        {italic()}
        Italic
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem class="button secondary">
        {underline()}
        Underline
      </Ariakit.ToolbarItem>
    </Ariakit.Toolbar>
  );
}
