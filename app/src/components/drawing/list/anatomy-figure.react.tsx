/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/list.ariakit.react";
import {
  List,
  ListItem,
  ListItemGuide,
  ListItemMarker,
} from "@ariakit/ui/components/list.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "List",
    side: "end",
    at: 0.12,
    text: "The list, which sets the look of its rows.",
    props: [
      { name: "ordered", text: "Numbers the rows." },
      { name: "$marker", text: "The marker, such as bullet, icon, or none." },
      { name: "$guide", text: "Whether a line joins the markers." },
      { name: "$gap", text: "The space between the rows." },
    ],
  },
  {
    name: "ListItem",
    side: "end",
    at: 0.5,
    text: "A row. It adds its marker and its guide for you.",
    props: [
      { name: "checked", text: "Shows a check, or an empty circle." },
      { name: "progress", text: "Shows how far a step is, from 0 to 1." },
      { name: "icon", text: "The icon in a marker of the icon kind." },
      { name: "marker", text: "Props for the marker of this row." },
      { name: "guide", text: "Props for the guide of this row." },
    ],
  },
  {
    name: "ListItemMarker",
    side: "start",
    text: "The number, the bullet, or the check. It lines up with the first line of the row.",
    props: [{ name: "$layer", text: "The color, such as brand." }],
  },
  {
    name: "ListItemGuide",
    side: "start",
    text: "The line to the next marker, such as between the steps of a task.",
    props: [
      { name: "$edge", text: "The color of the line." },
      { name: "$line", text: "Solid, dashed, or dotted." },
    ],
  },
];

export default function ListAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a list"
      parts={parts}
      defaultPart="ListItem"
      width={232}
    >
      <List data-part="List" ordered $guide>
        <ListItem checked guide={<ListItemGuide data-part="ListItemGuide" />}>
          Create an account
        </ListItem>
        <ListItem
          data-part="ListItem"
          marker={<ListItemMarker data-part="ListItemMarker" />}
        >
          Add the people of your team
        </ListItem>
        <ListItem>Send the invoice</ListItem>
      </List>
    </Anatomy>
  );
}
