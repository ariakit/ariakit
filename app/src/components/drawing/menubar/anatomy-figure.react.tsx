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
import { comboboxItem } from "@ariakit/ui/styles/combobox";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { separator } from "@ariakit/ui/styles/separator";
import { useAnatomyPopup } from "../anatomy-popup.ts";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "Menubar",
    side: "start",
    text: "The row of menus. The Tab key goes to it once, and the arrow keys move between its items.",
    props: [
      {
        name: "focusLoop",
        text: "Whether the arrow keys go from the last item to the first one. They do by default.",
      },
    ],
  },
  {
    name: "MenuProvider",
    side: "start",
    at: 0.5,
    provider: ["MenuButton", "Menu"],
    text: "Holds the state of one menu. Each menu in the bar has its own.",
    props: [
      { name: "open", text: "Whether the menu shows." },
      {
        name: "values",
        text: "The checked items of the menu, by their names.",
      },
    ],
  },
  {
    name: "MenuButton",
    side: "top",
    text: "Opens its menu. Put it in the render prop of a MenuItem, so the arrow keys reach it. While one menu is open, the pointer opens the others.",
  },
  {
    name: "Menu",
    side: "end",
    at: 0.94,
    text: "The popup with the items. The left and right arrow keys go to the next menu of the bar.",
    props: [
      {
        name: "gutter",
        text: "The space between the bar and the menu.",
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
    side: "end",
    text: "An action in a menu. Right in the bar, it’s a link or an action without a menu.",
    props: [
      {
        name: "hideOnClick",
        text: "Whether a click closes the menus.",
      },
    ],
  },
  {
    name: "MenuSeparator",
    side: "end",
    text: "A line between two groups of items. The arrow keys go past it.",
  },
];

function ViewMenu() {
  const store = ak.useMenuStore();
  const popup = useAnatomyPopup(store);
  return (
    <ak.MenuProvider store={store}>
      <ak.MenuItem
        data-part="MenuButton"
        render={<ak.MenuButton />}
        {...popoverDisclosure.jsx()}
      >
        View
      </ak.MenuItem>
      <ak.Menu
        data-part="Menu"
        gutter={4}
        shift="content"
        hideOnHoverOutside={false}
        {...popup}
        {...popover.jsx({
          $rounded: "lg",
          $innerRounded: true,
          $p: 1,
          className: "min-w-32 transition-none",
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
        <ak.MenuItem {...comboboxItem.jsx()}>Full screen</ak.MenuItem>
      </ak.Menu>
    </ak.MenuProvider>
  );
}

export default function MenubarAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a menubar"
      parts={parts}
      defaultPart="Menubar"
      width={240}
      height="11.5rem"
    >
      <ak.Menubar
        data-part="Menubar"
        aria-label="Editor"
        className="flex w-fit gap-1"
      >
        <ak.MenuItem {...popoverDisclosure.jsx()}>Edit</ak.MenuItem>
        {/* A menu is wider than its button. As the last one, its area has no
            other button in it. */}
        <ViewMenu />
      </ak.Menubar>
    </Anatomy>
  );
}
