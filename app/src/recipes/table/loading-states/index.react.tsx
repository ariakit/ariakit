import * as ak from "@ariakit/react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Skeleton,
  SkeletonFill,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import {
  Table,
  TableCell,
  TableCellSlot,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { KeyRound, Plus, RotateCw, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";
import type { ComponentProps } from "react";

// The head stays in every state, so the columns stay in place. Loading rows are
// skeleton lines that fade into the data, and the empty and error states are
// one cell that spans every column.
const states = ["loaded", "loading", "empty", "error"] as const;

type State = (typeof states)[number];

function isState(value: unknown): value is State {
  return states.some((state) => state === value);
}

const COLUMN_COUNT = 5;

export default function Example() {
  const headingId = useId();
  const [state, setState] = useState<State>("loaded");
  const loading = state === "loading";
  return (
    <div className="grid w-4xl max-w-full gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Try again moves focus to the heading, so a script can focus it,
            but it stays out of the tab order. */}
        <Heading id={headingId} $level={4} tabIndex={-1}>
          API keys
        </Heading>
        <p className="sr-only" aria-live="polite">
          {loading ? "Loading API keys" : ""}
        </p>
        <ak.RadioProvider
          value={state}
          setValue={(value) => {
            if (!isState(value)) return;
            setState(value);
          }}
        >
          <ak.RadioGroup aria-label="State" render={<ButtonGroup />}>
            {states.map((value) => (
              <ak.Radio
                key={value}
                value={value}
                type="button"
                render={<Button $selectedOffset={2} />}
              >
                <ButtonLabel>
                  {value[0]?.toUpperCase()}
                  {value.slice(1)}
                </ButtonLabel>
              </ak.Radio>
            ))}
          </ak.RadioGroup>
        </ak.RadioProvider>
      </div>
      <Table
        $borderInline={false}
        aria-busy={loading}
        aria-labelledby={headingId}
        container={{ $border: true }}
        // The scroller is a query container, so a state message can take its
        // visible width when the columns overflow it.
        scroller={{ className: "@container/table-scroller" }}
        $nowrap
      >
        <TableRowGroup group="head">
          {/* The columns have minimum widths that fit the placeholders and the
              values, so the table doesn't move when the keys load. */}
          <TableRow>
            <TableCell $grow className="min-w-48">
              Name
            </TableCell>
            <TableCell className="min-w-36">Key</TableCell>
            <TableCell className="min-w-28">Access</TableCell>
            <TableCell className="min-w-28">Created</TableCell>
            <TableCell className="min-w-40">Last used</TableCell>
          </TableRow>
        </TableRowGroup>
        {state === "empty" && (
          <TableRowGroup>
            <TableRow $hover={false}>
              <TableCell colSpan={COLUMN_COUNT}>
                <StateMessage>
                  <Frame
                    $layer
                    $p="none"
                    $rounded="full"
                    $ink={70}
                    className="mb-1 grid size-10 place-items-center"
                  >
                    <KeyRound aria-hidden className="size-5" />
                  </Frame>
                  <Text $weight="semibold" render={<p />}>
                    No API keys yet
                  </Text>
                  <Text
                    $size="sm"
                    $ink={70}
                    render={<p />}
                    className="max-w-xs"
                  >
                    Create a key to call the API from your server. You can limit
                    each key to read-only access.
                  </Text>
                  <Button $kind="bevel" $layer="brand" className="mt-2">
                    <ButtonSlot>
                      <Plus />
                    </ButtonSlot>
                    <ButtonLabel>Create key</ButtonLabel>
                  </Button>
                </StateMessage>
              </TableCell>
            </TableRow>
          </TableRowGroup>
        )}
        {state === "error" && (
          <TableRowGroup>
            <TableRow $hover={false}>
              <TableCell colSpan={COLUMN_COUNT}>
                <StateMessage role="alert">
                  <Text $text="danger" render={<span />}>
                    <TriangleAlert aria-hidden className="size-6" />
                  </Text>
                  <Text $weight="semibold" render={<p />}>
                    Couldn't load the API keys
                  </Text>
                  <Text
                    $size="sm"
                    $ink={70}
                    render={<p />}
                    className="max-w-xs"
                  >
                    Check your connection and try again.
                  </Text>
                  <Button
                    $border
                    className="mt-2"
                    onClick={(event) => {
                      setState("loading");
                      // The button leaves with the error, so focus moves to the
                      // heading that names the table.
                      event.currentTarget.ownerDocument
                        .getElementById(headingId)
                        ?.focus();
                    }}
                  >
                    <ButtonSlot>
                      <RotateCw />
                    </ButtonSlot>
                    <ButtonLabel>Try again</ButtonLabel>
                  </Button>
                </StateMessage>
              </TableCell>
            </TableRow>
          </TableRowGroup>
        )}
        {(state === "loaded" || state === "loading") && (
          <Skeleton loading={loading} render={<TableRowGroup />}>
            {(loading ? placeholders : apiKeys).map((key, index) => (
              <TableRow key={index}>
                <TableCell header="row">
                  <SkeletonLine className="w-28">{key?.name}</SkeletonLine>
                </TableCell>
                <TableCell $font="mono" $size="sm">
                  <SkeletonLine className="w-24">{key?.preview}</SkeletonLine>
                </TableCell>
                <TableCell>
                  <TableCellSlot $kind="box">
                    <SkeletonFill>
                      <Badge
                        $layer={key?.access === "Full" ? "warning" : undefined}
                      >
                        <BadgeLabel>{key?.access ?? "Read only"}</BadgeLabel>
                      </Badge>
                    </SkeletonFill>
                  </TableCellSlot>
                </TableCell>
                <TableCell $ink={70}>
                  <SkeletonLine className="w-16">{key?.created}</SkeletonLine>
                </TableCell>
                <TableCell $ink={70}>
                  <SkeletonLine className="w-20">{key?.lastUsed}</SkeletonLine>
                </TableCell>
              </TableRow>
            ))}
          </Skeleton>
        )}
      </Table>
    </div>
  );
}

// Sticks to the start of the scroller and takes its visible width, less the
// side padding of the cell, so the message stays centered when the columns are
// wider than the scroller.
function StateMessage(props: ComponentProps<"div">) {
  return (
    <div
      {...props}
      className="sticky inset-s-(--table-ps) grid w-[calc(100cqi-var(--table-ps)-var(--table-pe))] justify-items-center gap-2 py-8 text-center whitespace-normal"
    />
  );
}

interface ApiKey {
  name: string;
  preview: string;
  access: "Full" | "Read only";
  created: string;
  lastUsed: string;
}

const placeholders: (ApiKey | undefined)[] = Array.from(
  { length: 4 },
  () => undefined,
);

const apiKeys: ApiKey[] = [
  {
    name: "Production server",
    preview: "sk_live_…4f2a",
    access: "Full",
    created: "Mar 3",
    lastUsed: "2 minutes ago",
  },
  {
    name: "Analytics export",
    preview: "sk_live_…91cd",
    access: "Read only",
    created: "Jun 18",
    lastUsed: "Yesterday",
  },
  {
    name: "Staging",
    preview: "sk_test_…07be",
    access: "Full",
    created: "Aug 9",
    lastUsed: "5 days ago",
  },
  {
    name: "Zapier",
    preview: "sk_live_…c3e8",
    access: "Read only",
    created: "Oct 27",
    lastUsed: "Never",
  },
];
