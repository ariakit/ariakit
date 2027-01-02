import * as ak from "@ariakit/react";
import { Checkbox } from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Table,
  TableCell,
  TableCellContent,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { useId, useState } from "react";

const channels = [
  { value: "email", label: "Email" },
  { value: "push", label: "Push" },
];

const events = [
  {
    value: "comments",
    label: "Comments",
    description: "Replies to your posts",
  },
  {
    value: "mentions",
    label: "Mentions",
    description: "Someone writes your name",
  },
  {
    value: "tasks",
    label: "Tasks",
    description: "A task is assigned to you",
  },
  {
    value: "releases",
    label: "Releases",
    description: "A new version is out",
  },
];

/** Gets the values of all events in one channel, such as `email:comments`. */
function getChannelValues(channel: string) {
  return events.map((event) => `${channel}:${event.value}`);
}

export default function Example() {
  const id = useId();
  const [selected, setSelected] = useState([
    ...getChannelValues("email"),
    "push:mentions",
    "push:tasks",
  ]);

  const toggleChannel = (channel: string, checked: boolean) => {
    const values = getChannelValues(channel);
    const others = selected.filter((value) => !values.includes(value));
    setSelected(checked ? [...others, ...values] : others);
  };

  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      className="grid w-[28rem] max-w-full gap-4 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={`${id}-heading`}>
          Activity notifications
        </Heading>
        <HeadingDescription className="text-sm">
          Changes are saved as you make them.
        </HeadingDescription>
      </div>
      <Table
        aria-labelledby={`${id}-heading`}
        $borderBlock
        container={{ $cover: true }}
      >
        <TableRowGroup group="head">
          <TableRow>
            <TableCell $grow>Event</TableCell>
            {channels.map((channel) => (
              <TableCell
                key={channel.value}
                id={`${id}-${channel.value}`}
                // A header cell starts its text at the side by default.
                className="min-w-16 px-1 text-center!"
              >
                {channel.label}
              </TableCell>
            ))}
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          <TableRow>
            <TableCell header="row" id={`${id}-all`}>
              All events
            </TableCell>
            {channels.map((channel) => {
              const values = getChannelValues(channel.value);
              const count = values.filter((value) =>
                selected.includes(value),
              ).length;
              const all = count === values.length;
              return (
                // The label covers the cell, so a click anywhere in it works.
                <TableCell key={channel.value} className="relative">
                  <label className="absolute inset-0 grid cursor-pointer place-items-center">
                    {/* It stays out of the provider below, which would add it
                        to the values. */}
                    <Checkbox
                      checked={all || (count > 0 && "mixed")}
                      aria-labelledby={`${id}-all ${id}-${channel.value}`}
                      aria-controls={values
                        .map((value) => `${id}-${value}`)
                        .join(" ")}
                      onChange={() => toggleChannel(channel.value, !all)}
                    />
                  </label>
                </TableCell>
              );
            })}
          </TableRow>
          <ak.CheckboxProvider value={selected} setValue={setSelected}>
            {events.map((event) => (
              <TableRow key={event.value}>
                <TableCell header="row">
                  <TableCellContent>
                    <TableCellText id={`${id}-${event.value}`} $weight="medium">
                      {event.label}
                    </TableCellText>
                    <TableCellText $size="sm" $ink={70} $weight="normal">
                      {event.description}
                    </TableCellText>
                  </TableCellContent>
                </TableCell>
                {channels.map((channel) => {
                  const value = `${channel.value}:${event.value}`;
                  return (
                    <TableCell key={channel.value} className="relative">
                      <label className="absolute inset-0 grid cursor-pointer place-items-center">
                        <Checkbox
                          id={`${id}-${value}`}
                          name="notifications"
                          value={value}
                          aria-labelledby={`${id}-${event.value} ${id}-${channel.value}`}
                        />
                      </label>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </ak.CheckboxProvider>
        </TableRowGroup>
      </Table>
    </Frame>
  );
}
