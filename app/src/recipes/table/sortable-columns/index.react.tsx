import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import type { TableSortValue } from "@ariakit/ui/components/table.ariakit.react";
import {
  Table,
  TableCell,
  TableCellSlot,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useId, useState } from "react";

// Use a status message because screen readers may miss aria-sort changes.
type SortKey = "amount" | "customer" | "date";

interface Sort {
  key: SortKey;
  direction: Exclude<TableSortValue, "none">;
}

const PAGE_SIZE = 8;

const columns: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "amount", label: "Amount", numeric: true },
  { key: "customer", label: "Customer" },
  { key: "date", label: "Date" },
];

export default function Example() {
  const headingId = useId();
  const [sort, setSort] = useState<Sort>({
    key: "date",
    direction: "descending",
  });
  const [page, setPage] = useState(0);
  // The status message stays empty until the first sort, so it announces only
  // the sorts that people make.
  const [sortChanged, setSortChanged] = useState(false);
  const sorted = sortPayments(payments, sort);
  const pageCount = Math.ceil(sorted.length / PAGE_SIZE);
  const start = page * PAGE_SIZE;
  const visible = sorted.slice(start, start + PAGE_SIZE);
  const sortLabel = columns.find((column) => column.key === sort.key)?.label;
  const sortMessage = `Sorted by ${sortLabel}, ${sort.direction}`;

  const getSort = (key: SortKey): TableSortValue => {
    if (sort.key !== key) return "none";
    return sort.direction;
  };

  const toggleSort = (key: SortKey) => {
    setPage(0);
    setSortChanged(true);
    setSort((current) => {
      if (current.key !== key) {
        // Numbers and dates start with the largest value, text with A.
        const direction = key === "customer" ? "ascending" : "descending";
        return { key, direction };
      }
      const direction =
        current.direction === "ascending" ? "descending" : "ascending";
      return { key, direction };
    });
  };

  const renderSortableHeader = (key: SortKey) => {
    const column = columns.find((entry) => entry.key === key);
    if (!column) return null;
    return (
      <TableCell
        numeric={column.numeric}
        sort={getSort(key)}
        sortButton={{ onClick: () => toggleSort(key) }}
      >
        {column.label}
      </TableCell>
    );
  };

  return (
    <div className="grid w-4xl max-w-full gap-3">
      <Heading id={headingId} $level={4}>
        Payments
      </Heading>
      {/* In the table, the column headers give the sort with aria-sort. */}
      <p className="sr-only" role="status">
        {sortChanged && sortMessage}
      </p>
      <Table
        aria-labelledby={headingId}
        $borderInline={false}
        container={{ $border: true }}
      >
        <TableRowGroup group="head">
          <TableRow>
            {renderSortableHeader("amount")}
            <TableCell>Status</TableCell>
            <TableCell $grow>Description</TableCell>
            {renderSortableHeader("customer")}
            {renderSortableHeader("date")}
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {visible.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell numeric $weight="medium" $nowrap>
                {formatAmount(payment.amount)}
                <Text $size="xs" $ink={60} $weight="normal" className="ms-1">
                  USD
                </Text>
              </TableCell>
              <TableCell>
                <TableCellSlot $kind="box">
                  <Badge $layer={statusLayers[payment.status]}>
                    <BadgeLabel>{payment.status}</BadgeLabel>
                  </Badge>
                </TableCellSlot>
              </TableCell>
              <TableCell $ink={70} $truncate>
                {payment.description}
              </TableCell>
              <TableCell $nowrap>{payment.customer}</TableCell>
              <TableCell $ink={70} $nowrap>
                {formatDate(payment.date)}
              </TableCell>
            </TableRow>
          ))}
        </TableRowGroup>
      </Table>
      <nav
        aria-label="Payment pages"
        className="flex items-center justify-between gap-3 text-sm"
      >
        {/* The range has several text nodes, so the live region reads all of
            it, not only the numbers that change. */}
        <Text $ink={70} aria-live="polite" aria-atomic render={<p />}>
          {start + 1}–{start + visible.length} of {sorted.length} results
        </Text>
        <div className="flex gap-1">
          <Button
            $border
            disabled={page === 0}
            accessibleWhenDisabled
            onClick={() => setPage(page - 1)}
          >
            <ButtonSlot>
              <IconChevronLeft aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Previous</ButtonLabel>
          </Button>
          <Button
            $border
            disabled={page >= pageCount - 1}
            accessibleWhenDisabled
            onClick={() => setPage(page + 1)}
          >
            <ButtonLabel>Next</ButtonLabel>
            <ButtonSlot>
              <IconChevronRight aria-hidden />
            </ButtonSlot>
          </Button>
        </div>
      </nav>
    </div>
  );
}

function sortPayments(list: Payment[], sort: Sort) {
  const factor = sort.direction === "ascending" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sort.key === "amount") return (a.amount - b.amount) * factor;
    if (sort.key === "date") return a.date.localeCompare(b.date) * factor;
    return a.customer.localeCompare(b.customer) * factor;
  });
}

const amountFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatAmount(cents: number) {
  return amountFormat.format(cents / 100);
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatDate(date: string) {
  return dateFormat.format(new Date(date));
}

// Only a status that people have to act on has a color, so it stands out.
const statusLayers = {
  Succeeded: undefined,
  Refunded: undefined,
  Failed: "danger",
  Uncaptured: "warning",
} as const;

interface Payment {
  id: string;
  amount: number;
  status: keyof typeof statusLayers;
  description: string;
  customer: string;
  date: string;
}

const customers = [
  "lena@example.com",
  "omar@example.com",
  "priya@example.com",
  "tom@example.com",
  "sofia@example.com",
  "kenji@example.com",
  "amara@example.com",
  "ravi@example.com",
];

const descriptions = [
  "Subscription update",
  "Annual plan, 5 seats",
  "Invoice INV-2048",
  "Monthly plan",
  "One-time setup fee",
  "Add-on: priority support",
];

const statusCycle = [
  "Succeeded",
  "Succeeded",
  "Succeeded",
  "Refunded",
  "Succeeded",
  "Failed",
  "Succeeded",
  "Uncaptured",
] as const;

// Deterministic sample data, so the server and the client render the same rows.
const payments: Payment[] = Array.from({ length: 21 }, (_, index) => {
  const day = 28 - index;
  const hour = (index * 7) % 24;
  return {
    id: `py_${1000 + index}`,
    amount: ((index * 7919) % 48000) + 1200,
    status: statusCycle[index % statusCycle.length] ?? "Succeeded",
    description: descriptions[index % descriptions.length] ?? "",
    customer: customers[(index * 3) % customers.length] ?? "",
    date: `2026-11-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:15:00Z`,
  };
});
