import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import * as icons from "./icons.solid.tsx";
import "./style.css";

const options = [
  { value: "Align Left", icon: icons.alignLeft },
  { value: "Align Center", icon: icons.alignCenter },
  { value: "Align Right", icon: icons.alignRight },
];

export default function Example() {
  const [value, setValue] = createSignal("Align Left");
  const selectedIcon = () =>
    options.find((option) => option.value === value())?.icon;
  return (
    <Ariakit.Toolbar class="toolbar">
      <Ariakit.ToolbarItem class="button secondary">
        {icons.bold()} Bold
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem class="button secondary">
        {icons.italic()} Italic
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem class="button secondary">
        {icons.underline()} Underline
      </Ariakit.ToolbarItem>
      <Ariakit.ToolbarSeparator class="separator" />
      <Ariakit.ComboboxProvider
        selectedValue={value()}
        setSelectedValue={setValue}
      >
        <Ariakit.ComboboxSelect
          aria-label="Text alignment"
          class="button secondary"
          render={(props) => (
            <Ariakit.ToolbarItem
              {...props}
              disabled={props.disabled === "" || props.disabled}
            />
          )}
        >
          {selectedIcon()?.()} {value()} <Ariakit.ComboboxSelectArrow />
        </Ariakit.ComboboxSelect>
        <Ariakit.ComboboxPopover gutter={4} class="popover">
          {options.map((option) => (
            <Ariakit.ComboboxItem value={option.value} class="select-item">
              {option.icon()} {option.value}
            </Ariakit.ComboboxItem>
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </Ariakit.Toolbar>
  );
}
