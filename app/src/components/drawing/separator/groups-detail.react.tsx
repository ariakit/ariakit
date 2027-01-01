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
import { Fragment } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const groups = [
  [
    ["From", "Leeds"],
    ["To", "Whitby"],
  ],
  [
    ["Leaves", "9:15"],
    ["Arrives", "11:40"],
  ],
  [
    ["Coach", "B"],
    ["Seat", "24"],
  ],
];

interface RowProps {
  row: string[];
}

function Row({ row: [name, value] }: RowProps) {
  return (
    <p className="flex justify-between gap-4">
      <span className="ak-ink-70">{name}</span>
      <span className="font-medium">{value}</span>
    </p>
  );
}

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
      className="w-full max-w-60 text-sm shadow-sm"
    >
      {lines ? (
        <div className="grid gap-2">
          {groups.flat().map((row, index) => (
            <Fragment key={row[0]}>
              {index > 0 && <Separator $line="solid" $my={0} />}
              <Row row={row} />
            </Fragment>
          ))}
        </div>
      ) : (
        <div className="grid gap-5">
          {groups.map((rows, index) => (
            <div key={index} className="grid gap-1">
              {rows.map((row) => (
                <Row key={row[0]} row={row} />
              ))}
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}

export default function SeparatorGroupsDetail() {
  return (
    <DoDontDrawing
      label="A ticket with space between its groups, and one with lines between all its rows"
      do={{
        text: "Put space between the groups. It shows which rows belong together.",
        children: <Ticket />,
      }}
      dont={{
        text: "Put a line between all the rows. Each row stands alone, and the groups are gone.",
        children: <Ticket lines />,
      }}
    />
  );
}
