import {
  Menu,
  MenuButton,
  MenuButtonArrow,
  MenuGroup,
  MenuGroupLabel,
  MenuItemCheck,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuProvider,
} from "@ariakit/react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import {
  comboboxGroup,
  comboboxGroupLabel,
  comboboxItem,
  comboboxItemCheck,
} from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

export default function Example() {
  const [view, setView] = useState({ sort: "newest", show: ["open"] });
  return (
    <MenuProvider values={view} setValues={(values) => setView(values)}>
      <MenuButton {...popoverDisclosure.jsx({ $lightnessPush: true })}>
        View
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
        <MenuGroup {...comboboxGroup.jsx()}>
          <MenuGroupLabel {...comboboxGroupLabel.jsx()}>Sort by</MenuGroupLabel>
          <MenuItemRadio name="sort" value="newest" {...comboboxItem.jsx()}>
            <MenuItemCheck {...comboboxItemCheck.jsx()} /> Newest
          </MenuItemRadio>
          <MenuItemRadio name="sort" value="oldest" {...comboboxItem.jsx()}>
            <MenuItemCheck {...comboboxItemCheck.jsx()} /> Oldest
          </MenuItemRadio>
        </MenuGroup>
        <MenuGroup {...comboboxGroup.jsx()}>
          <MenuGroupLabel {...comboboxGroupLabel.jsx()}>Show</MenuGroupLabel>
          <MenuItemCheckbox name="show" value="open" {...comboboxItem.jsx()}>
            <MenuItemCheck {...comboboxItemCheck.jsx()} /> Open
          </MenuItemCheckbox>
          <MenuItemCheckbox name="show" value="closed" {...comboboxItem.jsx()}>
            <MenuItemCheck {...comboboxItemCheck.jsx()} /> Closed
          </MenuItemCheckbox>
        </MenuGroup>
      </Menu>
    </MenuProvider>
  );
}
