import {
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuItem,
  MenuProvider,
  MenuSeparator,
} from "@ariakit/react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { separator } from "@ariakit/ui/styles/separator";

export default function Example() {
  return (
    <MenuProvider>
      <MenuButton {...popoverDisclosure.jsx({ $lightnessPush: true })}>
        Actions
        <MenuButtonArrow {...buttonSlot.jsx()} />
      </MenuButton>
      <Menu
        portal
        gutter={8}
        shift="content"
        {...popover.jsx({
          $rounded: "lg",
          $innerRounded: true,
          $p: 1,
          className: "min-w-40",
        })}
      >
        <MenuItem {...comboboxItem.jsx()}>Edit</MenuItem>
        <MenuItem {...comboboxItem.jsx()}>Share</MenuItem>
        <MenuItem disabled {...comboboxItem.jsx()}>
          Delete
        </MenuItem>
        <MenuSeparator {...separator.jsx({ $line: "solid", $my: 1 })} />
        <MenuItem {...comboboxItem.jsx()}>Report</MenuItem>
      </Menu>
    </MenuProvider>
  );
}
