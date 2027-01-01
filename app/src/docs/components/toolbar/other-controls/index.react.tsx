import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  Toolbar,
  ToolbarItem,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { frame } from "@ariakit/ui/styles/frame";
import { input } from "@ariakit/ui/styles/input";

export default function Example() {
  return (
    <Toolbar
      aria-label="Text"
      {...frame.jsx({
        $lighten: true,
        $rounded: "xl",
        $border: true,
        $p: 1,
        $gap: true,
        className: "flex flex-wrap",
      })}
    >
      <ToolbarItem {...button.jsx({ $size: "sm" })}>
        Clear formatting
      </ToolbarItem>
      <ComboboxProvider defaultSelectedValue="Left">
        <ComboboxSelect
          aria-label="Alignment"
          render={<ToolbarItem />}
          {...comboboxSelect.jsx({ $size: "sm", className: "items-center" })}
        />
        <ComboboxPopover
          aria-label="Alignment"
          portal
          gutter={8}
          shift="content"
          {...comboboxPopover.jsx()}
        >
          <ComboboxItem value="Left" {...comboboxItem.jsx()} />
          <ComboboxItem value="Center" {...comboboxItem.jsx()} />
          <ComboboxItem value="Right" {...comboboxItem.jsx()} />
        </ComboboxPopover>
      </ComboboxProvider>
      <ToolbarItem
        render={<input aria-label="Font size" defaultValue="16" />}
        {...input.jsx({ $size: "sm", className: "w-12" })}
      />
    </Toolbar>
  );
}
