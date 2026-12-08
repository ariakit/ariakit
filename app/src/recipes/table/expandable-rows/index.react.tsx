import * as ak from "@ariakit/react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import type { TableCellProps } from "@ariakit/ui/components/table.ariakit.react";
import {
  Table,
  TableCell,
  TableCellContent,
  TableCellFrame,
  TableCellSlot,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  ChevronRight,
  CircleCheck,
  CircleX,
  GitBranch,
  LoaderCircle,
} from "lucide-react";
import { useRef, useState } from "react";
import { isPassiveRowClick, preventRowClickSelection } from "../row-click.ts";

// A button in the first cell shows a details row under its row. The details row
// spans the other columns, so its content can have any layout. The button names
// the deployment it expands, and aria-controls points to the details row. A
// click on the row toggles it too, but a click on the commit link in the row
// only follows the link.
export default function Example() {
  return (
    <Table
      aria-label="Deployments"
      $borderInline={false}
      container={{ $border: true, className: "w-4xl max-w-full" }}
      $size="sm"
    >
      <TableRowGroup group="head">
        <TableRow>
          <TableCell $fit>
            <span className="sr-only">Details</span>
          </TableCell>
          <TableCell $fit>Status</TableCell>
          <TableCell $grow className="min-w-40">
            Commit
          </TableCell>
          <TableCell $fit>Environment</TableCell>
          <TableCell $fit numeric>
            Duration
          </TableCell>
          <TableCell $fit numeric>
            Age
          </TableCell>
        </TableRow>
      </TableRowGroup>
      <TableRowGroup>
        {deployments.map((deployment, index) => (
          <DeploymentRows
            key={deployment.id}
            deployment={deployment}
            defaultOpen={index === 1}
          />
        ))}
      </TableRowGroup>
    </Table>
  );
}

function DeploymentRows({
  deployment,
  defaultOpen,
}: {
  deployment: Deployment;
  defaultOpen?: boolean;
}) {
  const status = statuses[deployment.status];
  const buttonRef = useRef<HTMLButtonElement>(null);
  // Only a row that the user toggles animates in, not a row that is open on
  // load. A Disclosure checks for focus in the page instead, but a click on the
  // row doesn't move focus.
  const [toggled, setToggled] = useState(false);
  return (
    <ak.DisclosureProvider
      defaultOpen={defaultOpen}
      setOpen={() => setToggled(true)}
    >
      {/* A click on the row is a larger target for the same button. */}
      <TableRow
        className="cursor-pointer"
        onMouseDown={preventRowClickSelection}
        onClick={(event) => {
          if (!isPassiveRowClick(event)) return;
          buttonRef.current?.click();
        }}
      >
        <TableCell>
          <TableCellSlot $kind="box" $aspect="square">
            <ak.Disclosure
              ref={buttonRef}
              render={
                <Button
                  aria-label={`Details of ${deployment.id}`}
                  $p={1}
                  className="group"
                />
              }
            >
              <ButtonSlot>
                <ChevronRight className="transition-transform group-aria-expanded:rotate-90 motion-reduce:transition-none" />
              </ButtonSlot>
            </ak.Disclosure>
          </TableCellSlot>
        </TableCell>
        <TableCell>
          <TableCellFrame $text={status.text} $nowrap>
            <TableCellSlot aria-hidden>
              <status.icon />
            </TableCellSlot>
            <TableCellText>{deployment.status}</TableCellText>
          </TableCellFrame>
        </TableCell>
        <TableCell header="row" $weight="normal" $truncate>
          <TableCellContent>
            <TableCellText $truncate>{deployment.message}</TableCellText>
            {/* In a narrow column, the branch name truncates, and the commit
                link stays at its end. */}
            <SlotFrame $p="none" $size="xs" $ink={70}>
              <SlotFrameSlot aria-hidden>
                <GitBranch />
              </SlotFrameSlot>
              <SlotFrameText $truncate>{deployment.branch}</SlotFrameText>
              <SlotFrameSlot $kind="text">
                {/* The row ignores clicks on a link, so this click opens the
                    commit and doesn't toggle the row. */}
                <Link href={`#${deployment.id}`} className="font-mono">
                  {deployment.id}
                </Link>
              </SlotFrameSlot>
            </SlotFrame>
          </TableCellContent>
        </TableCell>
        <TableCell>{deployment.environment}</TableCell>
        <TableCell numeric $nowrap>
          {deployment.duration}
        </TableCell>
        <TableCell numeric $ink={70} $nowrap>
          {deployment.age}
        </TableCell>
      </TableRow>
      {/* The visibility transition keeps the closing row visible while its
          content collapses. Ariakit waits for it before it hides the row, and
          a hidden row isn't an edge of the table. */}
      <ak.DisclosureContent
        render={
          <TableRow
            $hover={false}
            data-toggled={toggled || undefined}
            className="group/details transition-[visibility] duration-300 not-data-open:invisible motion-reduce:duration-0"
          />
        }
      >
        {/* The steps start in the status column, under the run's status. */}
        <DetailsCell />
        <DetailsCell colSpan={5}>
          <ol className="grid max-w-sm gap-1.5">
            {deployment.steps.map((step) => {
              const stepStatus = statuses[step.status];
              return (
                <li key={step.name} className="flex items-center gap-2">
                  <Text $text={stepStatus.text} render={<span />}>
                    <stepStatus.icon aria-hidden className="size-4" />
                  </Text>
                  <span className="flex-1">{step.name}</span>
                  <span className="sr-only">{step.status}</span>
                  <Text $ink={70} className="tabular-nums">
                    {step.duration}
                  </Text>
                </li>
              );
            })}
          </ol>
        </DetailsCell>
      </ak.DisclosureContent>
    </ak.DisclosureProvider>
  );
}

// A cell of a details row. Like the content of a Disclosure, its content grows
// from a max height of 0 to max-content. It starts from 0 only in a row that
// the user toggled, so a row that is open on load doesn't animate. A browser
// that can't interpolate to max-content shows it at once. The padding is
// inside, so it collapses with the content, and it reads the side padding of
// the cell, which follows the gutter of the table at its edges.
function DetailsCell({ children, ...props }: TableCellProps) {
  return (
    <TableCell $lightnessOffset={0.5} className="p-0" {...props}>
      {/* Relative positioning makes the clip apply to absolute content too,
          such as visually hidden text. Otherwise, that content stays at its
          place below the closed row, and the table scrolls to it. */}
      <div className="relative max-h-0 overflow-clip transition-[max-height] duration-300 [interpolate-size:allow-keywords] group-data-open/details:max-h-max [[data-toggled]_&]:starting:max-h-0 motion-reduce:transition-none">
        <div className="ps-(--table-ps) pe-(--table-pe) py-(--table-py)">
          {children}
        </div>
      </div>
    </TableCell>
  );
}

const statuses = {
  Ready: { icon: CircleCheck, text: "success" },
  Failed: { icon: CircleX, text: "danger" },
  Building: { icon: LoaderCircle, text: "warning" },
} as const;

type Status = keyof typeof statuses;

interface Deployment {
  id: string;
  status: Status;
  message: string;
  branch: string;
  environment: string;
  duration: string;
  age: string;
  steps: { name: string; status: Status; duration: string }[];
}

const deployments: Deployment[] = [
  {
    id: "8f3a2c1",
    status: "Building",
    message: "Add delivery window to the order summary",
    branch: "feat/delivery-window",
    environment: "Preview",
    duration: "1m 12s",
    age: "1m",
    steps: [
      { name: "Install dependencies", status: "Ready", duration: "18s" },
      { name: "Build", status: "Building", duration: "54s" },
    ],
  },
  {
    id: "d41b9e7",
    status: "Failed",
    message: "Round tax amounts per line instead of per order",
    branch: "fix/tax-rounding",
    environment: "Preview",
    duration: "2m 03s",
    age: "26m",
    steps: [
      { name: "Install dependencies", status: "Ready", duration: "21s" },
      { name: "Build", status: "Ready", duration: "1m 18s" },
      { name: "Run tests", status: "Failed", duration: "24s" },
    ],
  },
  {
    id: "a90c55e",
    status: "Ready",
    message: "Rate limit the password reset endpoint",
    branch: "main",
    environment: "Production",
    duration: "2m 41s",
    age: "2h",
    steps: [
      { name: "Install dependencies", status: "Ready", duration: "19s" },
      { name: "Build", status: "Ready", duration: "1m 22s" },
      { name: "Run tests", status: "Ready", duration: "48s" },
      { name: "Deploy", status: "Ready", duration: "12s" },
    ],
  },
  {
    id: "6e7d013",
    status: "Ready",
    message: "Move invoice emails to the new template system",
    branch: "main",
    environment: "Production",
    duration: "2m 37s",
    age: "Yesterday",
    steps: [
      { name: "Install dependencies", status: "Ready", duration: "20s" },
      { name: "Build", status: "Ready", duration: "1m 19s" },
      { name: "Run tests", status: "Ready", duration: "46s" },
      { name: "Deploy", status: "Ready", duration: "12s" },
    ],
  },
];
