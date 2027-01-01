import {
  Menu,
  Menubar,
  MenuButton,
  MenuItem,
  MenuProvider,
  MenuSeparator,
} from "@ariakit/react";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { separator } from "@ariakit/ui/styles/separator";

export default function Example() {
  return (
    <Menubar aria-label="Editor" className="flex gap-1">
      <MenuProvider>
        <MenuItem render={<MenuButton />} {...popoverDisclosure.jsx()}>
          File
        </MenuItem>
        <Menu
          portal
          gutter={4}
          shift="content"
          {...popover.jsx({
            $rounded: "lg",
            $innerRounded: true,
            $p: 1,
            className: "min-w-40",
          })}
        >
          <MenuItem {...comboboxItem.jsx()}>New tab</MenuItem>
          <MenuItem {...comboboxItem.jsx()}>New window</MenuItem>
          <MenuSeparator {...separator.jsx({ $line: "solid", $my: 1 })} />
          <MenuItem {...comboboxItem.jsx()}>Print</MenuItem>
        </Menu>
      </MenuProvider>
      <MenuProvider>
        <MenuItem render={<MenuButton />} {...popoverDisclosure.jsx()}>
          Edit
        </MenuItem>
        <Menu
          portal
          gutter={4}
          shift="content"
          {...popover.jsx({
            $rounded: "lg",
            $innerRounded: true,
            $p: 1,
            className: "min-w-40",
          })}
        >
          <MenuItem {...comboboxItem.jsx()}>Undo</MenuItem>
          <MenuItem {...comboboxItem.jsx()}>Redo</MenuItem>
          <MenuSeparator {...separator.jsx({ $line: "solid", $my: 1 })} />
          <MenuItem {...comboboxItem.jsx()}>Cut</MenuItem>
          <MenuItem {...comboboxItem.jsx()}>Copy</MenuItem>
          <MenuItem {...comboboxItem.jsx()}>Paste</MenuItem>
        </Menu>
      </MenuProvider>
      <MenuProvider>
        <MenuItem render={<MenuButton />} {...popoverDisclosure.jsx()}>
          View
        </MenuItem>
        <Menu
          portal
          gutter={4}
          shift="content"
          {...popover.jsx({
            $rounded: "lg",
            $innerRounded: true,
            $p: 1,
            className: "min-w-40",
          })}
        >
          <MenuItem {...comboboxItem.jsx()}>Zoom in</MenuItem>
          <MenuItem {...comboboxItem.jsx()}>Zoom out</MenuItem>
          <MenuSeparator {...separator.jsx({ $line: "solid", $my: 1 })} />
          <MenuItem {...comboboxItem.jsx()}>Full screen</MenuItem>
        </Menu>
      </MenuProvider>
    </Menubar>
  );
}
