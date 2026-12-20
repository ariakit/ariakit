import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { useId } from "react";

/**
 * Keeps the header and totals row in view inside a scroller with a maximum
 * height. Region names and yearly totals stick to opposite sides.
 */
export default function Example() {
  const headingId = useId();
  const totals = months.map((_, index) =>
    regions.reduce((sum, region) => sum + (region.values[index] ?? 0), 0),
  );
  const grandTotal = totals.reduce((sum, value) => sum + value, 0);
  return (
    <div className="grid w-4xl max-w-full gap-3">
      {/* A caption is part of the table, so it would scroll with the rows. The
        title stays above the scroller instead. */}
      <Heading id={headingId} $level={5}>
        Revenue by region, 2026{" "}
        <Text $ink={70} $weight="normal">
          (thousands of USD)
        </Text>
      </Heading>
      <Table
        aria-labelledby={headingId}
        $p={2.5}
        $size="sm"
        $nowrap
        container={{ $border: true, className: "max-h-96" }}
      >
        <TableRowGroup group="head" $sticky="top">
          <TableRow>
            <TableCell $sticky="start" className="min-w-40">
              Region
            </TableCell>
            {months.map((month) => (
              <TableCell key={month} numeric>
                {month}
              </TableCell>
            ))}
            <TableCell $sticky="end" numeric>
              Total
            </TableCell>
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {regions.map((region) => {
            const total = region.values.reduce((sum, value) => sum + value, 0);
            return (
              <TableRow key={region.name}>
                <TableCell header="row" $sticky="start">
                  {region.name}
                </TableCell>
                {region.values.map((value, index) => (
                  <TableCell key={months[index]} numeric>
                    {formatNumber(value)}
                  </TableCell>
                ))}
                <TableCell $sticky="end" numeric $weight="semibold">
                  {formatNumber(total)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableRowGroup>
        <TableRowGroup group="foot" $sticky="bottom" $lightnessOffset={0.5}>
          <TableRow>
            <TableCell header="row" $sticky="start">
              All regions
            </TableCell>
            {totals.map((value, index) => (
              <TableCell key={months[index]} numeric $weight="semibold">
                {formatNumber(value)}
              </TableCell>
            ))}
            <TableCell $sticky="end" numeric $weight="semibold">
              {formatNumber(grandTotal)}
            </TableCell>
          </TableRow>
        </TableRowGroup>
      </Table>
    </div>
  );
}

const numberFormat = new Intl.NumberFormat("en-US");

function formatNumber(value: number) {
  return numberFormat.format(value);
}

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const regionNames = [
  "North America",
  "South America",
  "Western Europe",
  "Northern Europe",
  "Eastern Europe",
  "Middle East",
  "Africa",
  "South Asia",
  "East Asia",
  "Southeast Asia",
  "Oceania",
];

// Deterministic sample data, so the server and the client render the same
// numbers.
const regions = regionNames.map((name, regionIndex) => ({
  name,
  values: months.map((_, monthIndex) => {
    const base = 120 + ((regionIndex * 97) % 380);
    const season = ((monthIndex * 37 + regionIndex * 11) % 60) - 20;
    return base + season + monthIndex * 4;
  }),
}));
