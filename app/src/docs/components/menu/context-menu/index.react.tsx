import { Menu, MenuItem, useMenuStore } from "@ariakit/react";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { frame } from "@ariakit/ui/styles/frame";
import { popover } from "@ariakit/ui/styles/popover";
import { useState } from "react";

export default function Example() {
  const [anchorRect, setAnchorRect] = useState({ x: 0, y: 0 });
  const menu = useMenuStore();
  return (
    <div
      onContextMenu={(event) => {
        event.preventDefault();
        setAnchorRect({ x: event.clientX, y: event.clientY });
        menu.show();
      }}
      {...frame.jsx({
        $lighten: true,
        $rounded: "xl",
        $border: true,
        $borderType: "dashed",
        $p: 4,
        className: "grid h-32 grid-cols-[minmax(0,15rem)] place-items-center",
      })}
    >
      Right-click here
      <Menu
        store={menu}
        modal
        getAnchorRect={() => anchorRect}
        aria-label="Page"
        {...popover.jsx({
          $rounded: "lg",
          $innerRounded: true,
          $p: 1,
          className: "min-w-40 outline-none",
        })}
      >
        <MenuItem {...comboboxItem.jsx()}>Back</MenuItem>
        <MenuItem {...comboboxItem.jsx()}>Reload</MenuItem>
      </Menu>
    </div>
  );
}
