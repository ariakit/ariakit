import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Radio } from "@ariakit/ui/components/radio.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { useId } from "react";
import { getPhoto } from "../../photos.ts";

const levels = [
  { value: "none", label: "None" },
  { value: "view", label: "View" },
  { value: "edit", label: "Edit" },
];

const areas = [
  { value: "orders", label: "Orders", level: "edit" },
  { value: "customers", label: "Customers", level: "view" },
  { value: "invoices", label: "Invoices", level: "view" },
  { value: "settings", label: "Settings", level: "none" },
];

export default function Example() {
  const id = useId();
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      className="@container/access grid w-[26rem] max-w-full gap-4 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <Avatar $size={10}>
          <AvatarImage {...getPhoto("1506794778202-cad84cf45f1d", 40)} />
          <AvatarFallback>SO</AvatarFallback>
        </Avatar>
        <div>
          <Heading $level={5} id={`${id}-heading`}>
            What Sam can do
          </Heading>
          <p className="ak-ink-70 text-sm">Joined the shop today</p>
        </div>
      </div>
      <Table
        aria-labelledby={`${id}-heading`}
        $borderBlock
        container={{ $cover: true }}
      >
        <TableRowGroup group="head">
          <TableRow>
            <TableCell $grow>Area</TableCell>
            {levels.map((level) => (
              <TableCell
                key={level.value}
                id={`${id}-${level.value}`}
                // A header cell starts its text at the side by default.
                className="min-w-11 px-1 text-center! @2xs/access:min-w-16"
              >
                {level.label}
              </TableCell>
            ))}
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {areas.map((area) => (
            <TableRow key={area.value}>
              <TableCell
                header="row"
                id={`${id}-${area.value}`}
                $weight="medium"
              >
                {area.label}
              </TableCell>
              {levels.map((level) => (
                // The label covers the cell, so a click anywhere in it works.
                <TableCell key={level.value} className="relative">
                  <label className="absolute inset-0 grid cursor-pointer place-items-center">
                    {/* The radios of a row share a name, so the browser checks
                        one of them, and the arrow keys stay in the row. */}
                    <Radio
                      name={area.value}
                      value={level.value}
                      defaultChecked={level.value === area.level}
                      aria-labelledby={`${id}-${area.value} ${id}-${level.value}`}
                    />
                  </label>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableRowGroup>
      </Table>
    </Frame>
  );
}
