import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { ButtonSeparator } from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxGroup,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

const columns = [
  { key: "customer", label: "Customer" },
  { key: "plan", label: "Plan" },
  { key: "seats", label: "Seats" },
] as const;

const rows = [
  { customer: "Northwind, Inc.", plan: "Business", seats: 48 },
  { customer: "Blue Harbor", plan: "Team", seats: 12 },
  { customer: "Kestrel Labs", plan: "Business", seats: 95 },
  { customer: "Juniper & Co", plan: "Starter", seats: 3 },
];

const formats = [
  { name: "CSV", description: "Comma-separated values" },
  { name: "JSON", description: "A list of objects" },
  // Spreadsheets split a pasted text into cells at the tabs, not at the commas.
  { name: "TSV", description: "Pastes into spreadsheet cells" },
] as const;

type Format = (typeof formats)[number]["name"];

function getTableText(format: Format) {
  if (format === "JSON") {
    return JSON.stringify(rows, null, 2);
  }
  const separator = format === "CSV" ? "," : "\t";
  const lines = [
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => String(row[column.key]))),
  ];
  return lines
    .map((cells) =>
      cells.map((cell) => quoteCell(cell, separator)).join(separator),
    )
    .join("\n");
}

// Without quotes, a separator or a line break in a cell would start a new one.
function quoteCell(cell: string, separator: string) {
  const special = [separator, '"', "\n", "\r"];
  if (!special.some((character) => cell.includes(character))) return cell;
  return `"${cell.replaceAll('"', '""')}"`;
}

export default function Example() {
  const headingId = useId();
  const copyRef = useRef<HTMLButtonElement>(null);
  const [format, setFormat] = useState<Format>("CSV");

  const copyAs = (nextFormat: Format) => {
    // Render the new format first, so the button copies it.
    flushSync(() => setFormat(nextFormat));
    // The copy button then reports the result, and with the focus on it, screen
    // readers can read "Copied".
    copyRef.current?.focus();
    copyRef.current?.click();
  };

  return (
    <div className="grid w-xl max-w-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading id={headingId} $level={4}>
          Customers
        </Heading>
        <ButtonGroup aria-label="Copy table" $border $p="none">
          <CopyButton ref={copyRef} value={() => getTableText(format)}>
            Copy {format}
          </CopyButton>
          <ButtonSeparator $size="full" aria-hidden />
          {/* Without a setter, typing on the closed arrow can't change the
              format. Only a choice in the list does, and it also copies. */}
          <ComboboxProvider selectedValue={format} placement="bottom-end">
            <ComboboxSelect aria-label="Copy as" displayValue="" />
            <ComboboxPopover>
              <ComboboxGroup label="Copy as">
                {formats.map(({ name, description }) => (
                  <ComboboxItem
                    key={name}
                    value={name}
                    checkmark="after"
                    onClick={() => copyAs(name)}
                  >
                    <ComboboxItemContent>
                      <ComboboxItemLabel>{name}</ComboboxItemLabel>
                      <ComboboxItemDescription>
                        {description}
                      </ComboboxItemDescription>
                    </ComboboxItemContent>
                  </ComboboxItem>
                ))}
              </ComboboxGroup>
            </ComboboxPopover>
          </ComboboxProvider>
        </ButtonGroup>
      </div>
      <Table
        aria-labelledby={headingId}
        $borderInline={false}
        container={{ $border: true }}
      >
        <TableRowGroup group="head">
          <TableRow>
            {columns.map(({ key, label }) => (
              <TableCell key={key} numeric={key === "seats"}>
                {label}
              </TableCell>
            ))}
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {rows.map((row) => (
            <TableRow key={row.customer}>
              <TableCell header="row">{row.customer}</TableCell>
              <TableCell>{row.plan}</TableCell>
              <TableCell numeric>{row.seats}</TableCell>
            </TableRow>
          ))}
        </TableRowGroup>
      </Table>
    </div>
  );
}
