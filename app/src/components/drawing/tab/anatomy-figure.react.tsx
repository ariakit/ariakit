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
import { tab, tabList, tabPanels, tabs } from "@ariakit/ui/styles/tabs";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "TabProvider",
    side: "end",
    at: 0.12,
    provider: true,
    text: "Holds the selected tab, and connects each tab to its panel.",
    props: [
      {
        name: "defaultSelectedId",
        text: "The tab that is selected at first. Without it, the first one.",
      },
      { name: "selectedId", text: "The tab, when your code keeps it." },
      {
        name: "selectOnMove",
        text: "Whether the arrow keys also select the tab. On by default.",
      },
    ],
  },
  {
    name: "TabList",
    side: "start",
    at: 0.5,
    text: "The row of tabs. The Tab key goes to the selected one, and the arrow keys move between them. Give it a name with aria-label.",
  },
  {
    name: "Tab",
    side: "top",
    text: "A button that shows its panel.",
    props: [
      { name: "id", text: "The name that its panel has in tabId." },
      { name: "disabled", text: "People can’t select it." },
    ],
  },
  {
    name: "TabPanel",
    side: "end",
    text: "The content of a tab. Only the panel of the selected tab shows.",
    props: [
      { name: "tabId", text: "The id of its tab." },
      {
        name: "unmountOnHide",
        text: "Takes it out of the page while another panel shows.",
      },
    ],
  },
];

export default function TabAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a tab list"
      parts={parts}
      defaultPart="Tab"
      width={320}
    >
      <ak.TabProvider defaultSelectedId="tab-anatomy-vegetables">
        <div {...tabs.jsx({ className: "w-full" })}>
          <ak.TabList
            data-part="TabList"
            aria-label="Groceries"
            {...tabList.jsx()}
          >
            <ak.Tab id="tab-anatomy-fruits" {...tab.jsx()}>
              Fruits
            </ak.Tab>
            <ak.Tab data-part="Tab" id="tab-anatomy-vegetables" {...tab.jsx()}>
              Vegetables
            </ak.Tab>
            <ak.Tab id="tab-anatomy-meat" {...tab.jsx()}>
              Meat
            </ak.Tab>
          </ak.TabList>
          <div {...tabPanels.jsx()}>
            <ak.TabPanel tabId="tab-anatomy-fruits">
              Apples, grapes, and oranges
            </ak.TabPanel>
            <ak.TabPanel data-part="TabPanel" tabId="tab-anatomy-vegetables">
              Carrots, onions, and potatoes
            </ak.TabPanel>
            <ak.TabPanel tabId="tab-anatomy-meat">
              Beef, chicken, and pork
            </ak.TabPanel>
          </div>
        </div>
      </ak.TabProvider>
    </Anatomy>
  );
}
