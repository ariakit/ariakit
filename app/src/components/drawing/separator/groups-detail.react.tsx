/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import { cx } from "clava";
import { Fragment } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const parts = [
  { title: "Leeds to Whitby", detail: "Tuesday, 9:15 to 11:40" },
  { title: "Coach B, seat 24", detail: "By the window, in the quiet coach" },
  { title: "One bag", detail: "Up to 20 kg, in the rack by the door" },
];

interface TicketProps {
  /** Whether there is a line between all the rows, in place of the groups. */
  lines?: boolean;
}

function Ticket({ lines }: TicketProps) {
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={4}
      // With lines, all the rows are as far from each other. Without them, the
      // space between the groups is larger than the one inside them.
      className={cx(
        "grid w-full max-w-72 text-sm shadow-sm",
        lines ? "gap-2" : "gap-4",
      )}
    >
      {parts.map(({ title, detail }, index) => {
        const rows = (
          <>
            <p className="text-base font-medium">{title}</p>
            {lines && <Separator $line="solid" $my={0} />}
            <p className="ak-ink-70">{detail}</p>
          </>
        );
        if (!lines) return <div key={title}>{rows}</div>;
        return (
          <Fragment key={title}>
            {index > 0 && <Separator $line="solid" $my={0} />}
            {rows}
          </Fragment>
        );
      })}
    </Frame>
  );
}

export default function SeparatorGroupsDetail() {
  return (
    <DoDontDrawing
      label="A ticket with space between its groups, and one with lines between all its rows"
      do={{
        text: "Put space between the groups. Each title stays with its details.",
        children: <Ticket />,
      }}
      dont={{
        text: "Put a line between all the rows. It cuts each title off from its details.",
        children: <Ticket lines />,
      }}
    />
  );
}
