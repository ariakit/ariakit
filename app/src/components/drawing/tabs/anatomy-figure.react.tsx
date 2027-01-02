/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/tabs.ariakit.react";
import {
  Tab,
  TabLabel,
  TabList,
  TabPanel,
  TabPanels,
  TabRow,
  TabRowButton,
  Tabs,
  TabSeparator,
  TabSlot,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { IconFileText, IconPlus } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getPadding } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Tabs",
    side: "end",
    at: 0.05,
    text: "The frame around the tabs and their panels. It also holds the state, as a TabProvider does without a frame.",
    props: [
      { name: "defaultSelectedId", text: "The tab that shows first." },
      { name: "selectOnMove", text: "Whether the arrow keys select a tab." },
      { name: "$rounded", text: "The corners, which the tabs follow." },
      { name: "$indent", text: "The space before the first tab." },
    ],
  },
  {
    name: "TabRow",
    side: "end",
    at: 0.75,
    text: "The list with the controls beside it, which the Tab key reaches. You need it only for controls, or for a row that stays in view.",
    props: [
      { name: "$sticky", text: "Keeps it in view while the page scrolls." },
    ],
  },
  {
    name: "TabList",
    side: "start",
    at: 0.2,
    text: "The tabs. When they don’t fit, they scroll, and fade at the ends.",
    props: [
      { name: "aria-label", text: "Says what the tabs are about." },
      { name: "onReorder", text: "Lets people move the tabs." },
    ],
  },
  {
    name: "Tab",
    side: "start",
    at: 0.8,
    text: "Shows its panel. The selected one and the panel are one surface.",
    props: [
      { name: "id", text: "Connects it to its panel." },
      { name: "$kind", text: "The look: folder, flat, or segmented." },
      { name: "onRemove", text: "Adds a mark that closes the tab." },
    ],
  },
  {
    name: "TabSlot",
    side: "top",
    text: "An icon, a badge, or a shortcut beside the label.",
  },
  {
    name: "TabLabel",
    side: "top",
    text: "The name of the tab. It gets heavier while the tab is selected, and nothing moves.",
  },
  {
    name: "TabSeparator",
    side: "top",
    text: "The line between two tabs. Set the separator prop of a tab to show it.",
  },
  {
    name: "TabRowButton",
    side: "top",
    text: "A button that looks like a tab, such as one that adds a tab.",
  },
  {
    name: "TabPanels",
    side: "end",
    at: 0.45,
    text: "The surface that all panels share.",
    props: [
      {
        name: "$p",
        text: "The space around the content.",
        mark: (boxes) => getPadding(boxes.TabPanels, boxes.TabPanel),
      },
    ],
  },
  {
    name: "TabPanel",
    side: "start",
    at: 0.6,
    text: "The content of one tab. The others stay in the page, hidden.",
    props: [
      { name: "tabId", text: "The id of its tab." },
      { name: "single", text: "Makes one panel serve all tabs." },
    ],
  },
];

export default function TabsAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of tabs"
      parts={parts}
      defaultPart="Tab"
      width={408}
    >
      <Tabs
        data-part="Tabs"
        defaultSelectedId="tabs-anatomy-goals"
        className="w-full"
      >
        <TabRow data-part="TabRow">
          <TabList data-part="TabList" aria-label="Notes">
            <Tab data-part="Tab" id="tabs-anatomy-goals">
              <TabSlot data-part="TabSlot">
                <IconFileText aria-hidden />
              </TabSlot>
              <TabLabel data-part="TabLabel">Goals</TabLabel>
            </Tab>
            <Tab id="tabs-anatomy-team" separator>
              <TabSlot>
                <IconFileText aria-hidden />
              </TabSlot>
              <TabLabel>Team</TabLabel>
            </Tab>
            <Tab
              id="tabs-anatomy-budget"
              separator={<TabSeparator data-part="TabSeparator" />}
            >
              <TabSlot>
                <IconFileText aria-hidden />
              </TabSlot>
              <TabLabel>Budget</TabLabel>
            </Tab>
          </TabList>
          <TabRowButton data-part="TabRowButton" aria-label="Add a note">
            <TabSlot>
              <IconPlus aria-hidden />
            </TabSlot>
          </TabRowButton>
        </TabRow>
        <TabPanels data-part="TabPanels">
          <TabPanel data-part="TabPanel" tabId="tabs-anatomy-goals">
            Open the new site in June, with a shop that works on a phone and
            pages that load in a second.
          </TabPanel>
          <TabPanel tabId="tabs-anatomy-team">Six people</TabPanel>
          <TabPanel tabId="tabs-anatomy-budget">The same as last year</TabPanel>
        </TabPanels>
      </Tabs>
    </Anatomy>
  );
}
