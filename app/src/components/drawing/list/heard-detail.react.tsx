/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { List, ListItem } from "@ariakit/ui/components/list.ariakit.react";
import { IconRocket } from "@tabler/icons-react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

const text = "[data-part=text]";

export default function ListHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for three rows of a list"
      width="10rem"
    >
      <HeardRow
        selector={["[role=img]", text]}
        longest={[
          { name: "Checked", role: "image", states: [] },
          { name: "Run the tests", role: "text", states: [] },
        ]}
        element={
          <List>
            <ListItem checked>
              <span data-part="text">Run the tests</span>
            </ListItem>
          </List>
        }
      >
        With <Code>checked</Code>, the marker is an image with a name, which
        comes before the text.
      </HeardRow>
      <HeardRow
        selector={["[role=img]", text]}
        longest={[
          { name: "Unchecked", role: "image", states: ["40% complete"] },
          { name: "Build the app", role: "text", states: [] },
        ]}
        element={
          <List>
            <ListItem progress={0.4}>
              <span data-part="text">Build the app</span>
            </ListItem>
          </List>
        }
      >
        With <Code>progress</Code>, the marker also has a description. At{" "}
        <Code>1</Code>, it’s checked, without a description.
      </HeardRow>
      <HeardRow
        selector={text}
        longest={{ name: "Publish it", role: "text", states: [] }}
        element={
          <List $marker="icon">
            <ListItem icon={<IconRocket aria-hidden />}>
              <span data-part="text">Publish it</span>
            </ListItem>
          </List>
        }
      >
        Screen readers skip an icon, so the text has to say what it shows.
      </HeardRow>
    </HeardRows>
  );
}
