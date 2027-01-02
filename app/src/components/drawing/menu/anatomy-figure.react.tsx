/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { buttonSlot } from "@ariakit/ui/styles/button";
import {
  comboboxGroup,
  comboboxGroupLabel,
  comboboxItem,
  comboboxItemCheck,
} from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { separator } from "@ariakit/ui/styles/separator";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "MenuProvider",
    side: "start",
    at: 0.06,
    provider: true,
    text: "Holds the state, and shares it with the button and the menu. A provider inside a menu makes a submenu.",
    props: [
      { name: "placement", text: "The side of the button for the menu." },
      { name: "values", text: "The checked items, by their names." },
      { name: "open", text: "Whether the menu shows." },
    ],
  },
  {
    name: "MenuButton",
    side: "start",
    text: "Opens the menu, and names it. In a submenu, it’s also an item of the menu around it.",
  },
  {
    name: "MenuButtonArrow",
    side: "end",
    text: "Points to the side where the menu opens.",
  },
  {
    name: "Menu",
    side: "end",
    at: 0.97,
    text: "The popup. It takes the focus when it opens, and the arrow keys or the first letter of an item move through it.",
    props: [
      {
        name: "gutter",
        text: "The space between the button and the menu.",
        mark: (boxes) => getSpaceBelow(boxes.MenuButton, boxes.Menu),
      },
      {
        name: "shift",
        text: "Moves it sideways. With “content”, the items line up with the text in the button.",
      },
      {
        name: "portal",
        text: "Puts it at the end of the page, so nothing cuts it off.",
      },
    ],
  },
  {
    name: "MenuItem",
    side: "start",
    text: "An action, or a link with the render prop. The menu closes after a click.",
    props: [
      { name: "hideOnClick", text: "Whether a click closes the menu." },
      { name: "disabled", text: "Turns the item off." },
    ],
  },
  {
    name: "MenuSeparator",
    side: "end",
    text: "A line between two kinds of items. Screen readers can find it too.",
  },
  {
    name: "MenuGroup",
    side: "end",
    at: 0.35,
    text: "Items that belong together. Screen readers say the name of the group with its first item.",
  },
  {
    name: "MenuGroupLabel",
    side: "start",
    text: "Names the group.",
  },
  {
    name: "MenuItemCheck",
    side: "start",
    text: "Shows a check mark while the item around it is checked, and keeps its place while it isn’t.",
  },
  {
    name: "MenuItemCheckbox",
    side: "start",
    text: "An item that people turn on or off. The menu stays open after a click.",
    props: [
      { name: "name", text: "Its key in the values of the provider." },
      { name: "value", text: "Its text in a list of checked items." },
    ],
  },
];

export default function MenuAnatomyFigure() {
  const menu = ak.useMenuStore({ defaultValues: { show: ["comments"] } });
  const popup = useAnatomyPopup(menu);
  return (
    <Anatomy
      label="The parts of a menu"
      parts={parts}
      defaultPart="Menu"
      width={232}
      height="15.5rem"
    >
      <ak.MenuProvider store={menu}>
        <ak.MenuButton
          data-part="MenuButton"
          {...popoverDisclosure.jsx({ $lightnessPush: true })}
        >
          View
          <ak.MenuButtonArrow
            data-part="MenuButtonArrow"
            {...buttonSlot.jsx()}
          />
        </ak.MenuButton>
        <ak.Menu
          data-part="Menu"
          gutter={8}
          shift="content"
          hideOnHoverOutside={false}
          {...popup}
          {...popover.jsx({
            $rounded: "lg",
            $innerRounded: true,
            $p: 1,
            className: "w-[100cqi] transition-none",
          })}
        >
          <ak.MenuItem data-part="MenuItem" {...comboboxItem.jsx()}>
            Zoom in
          </ak.MenuItem>
          <ak.MenuItem {...comboboxItem.jsx()}>Zoom out</ak.MenuItem>
          <ak.MenuSeparator
            data-part="MenuSeparator"
            {...separator.jsx({ $line: "solid", $my: 1 })}
          />
          <ak.MenuGroup data-part="MenuGroup" {...comboboxGroup.jsx()}>
            <ak.MenuGroupLabel
              data-part="MenuGroupLabel"
              {...comboboxGroupLabel.jsx()}
            >
              Show
            </ak.MenuGroupLabel>
            <ak.MenuItemCheckbox
              name="show"
              value="comments"
              {...comboboxItem.jsx()}
            >
              <ak.MenuItemCheck
                data-part="MenuItemCheck"
                {...comboboxItemCheck.jsx()}
              />
              Comments
            </ak.MenuItemCheckbox>
            <ak.MenuItemCheckbox
              name="show"
              value="changes"
              data-part="MenuItemCheckbox"
              {...comboboxItem.jsx()}
            >
              <ak.MenuItemCheck {...comboboxItemCheck.jsx()} />
              Changes
            </ak.MenuItemCheckbox>
          </ak.MenuGroup>
        </ak.Menu>
      </ak.MenuProvider>
    </Anatomy>
  );
}
