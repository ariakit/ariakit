import {
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuItem,
  MenuProvider,
} from "@ariakit/react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";

export default function Example() {
  return (
    <MenuProvider>
      <MenuButton {...popoverDisclosure.jsx({ $lightnessPush: true })}>
        Edit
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
        <MenuItem {...comboboxItem.jsx()}>Undo</MenuItem>
        <MenuItem {...comboboxItem.jsx()}>Redo</MenuItem>
        <MenuProvider>
          <MenuItem render={<MenuButton />} {...comboboxItem.jsx()}>
            Find
            <MenuButtonArrow {...buttonSlot.jsx({ className: "ms-auto" })} />
          </MenuItem>
          <Menu
            portal
            gutter={8}
            shift="content"
            {...popover.jsx({
              $rounded: "lg",
              $innerRounded: true,
              $p: 1,
            })}
          >
            <MenuItem {...comboboxItem.jsx()}>Next</MenuItem>
            <MenuItem {...comboboxItem.jsx()}>Previous</MenuItem>
          </Menu>
        </MenuProvider>
      </Menu>
    </MenuProvider>
  );
}
