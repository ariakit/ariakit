import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  Nav,
  NavLink,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellFull,
  ShellMain,
  ShellMainBody,
  ShellMainHeader,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarHeader,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  Table,
  TableCell,
  TableCellFrame,
  TableCellSlot,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconAlertTriangle,
  IconAntennaBars2,
  IconAntennaBars3,
  IconAntennaBars5,
  IconCircle,
  IconCircleCheck,
  IconCircleDashed,
  IconCircleDot,
  IconCircleDotFilled,
  IconFilter,
  IconHexagon,
  IconInbox,
  IconInboxFilled,
  IconLayoutKanban,
  IconLayoutKanbanFilled,
  IconLayoutSidebar,
  IconListCheck,
  IconListCheckFilled,
  IconPlus,
  IconSearch,
} from "@tabler/icons-react";
import { useId, useState } from "react";

export default function Example() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const sidebarId = useId();
  const headingId = useId();
  return (
    <Shell>
      <ShellSidebar
        id={sidebarId}
        open={sidebarOpen}
        $width="sm"
        aria-label="Workspace"
        landmark="nav"
      >
        <ShellSidebarHeader>
          <div className="flex items-center gap-2 px-2 font-semibold">
            <IconHexagon aria-hidden stroke={1.5} className="size-5" />
            Northwind
          </div>
        </ShellSidebarHeader>
        <ShellSidebarBody>
          <Nav $cover>
            {navigationLinks.map((link) => (
              <NavLink
                key={link.title}
                href="#"
                aria-current={link.current ? "page" : undefined}
              >
                <NavSlot>
                  {link.current ? (
                    <link.currentIcon aria-hidden />
                  ) : (
                    <link.icon aria-hidden stroke={1.5} />
                  )}
                </NavSlot>
                {link.title}
              </NavLink>
            ))}
          </Nav>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellMain $size="auto">
        <ShellMainHeader $border>
          <ShellStart>
            <div className="flex min-w-0 items-center gap-2">
              {/* The sidebar shows from 48rem, like this button. */}
              <Button
                aria-label="Toggle sidebar"
                aria-expanded={sidebarOpen}
                aria-controls={sidebarId}
                className="@max-3xl/shell:hidden"
                onClick={() => setSidebarOpen((open) => !open)}
              >
                <ButtonSlot>
                  <IconLayoutSidebar aria-hidden />
                </ButtonSlot>
              </Button>
              <Heading id={headingId} $level={5} className="truncate">
                Active issues
              </Heading>
              <Badge>
                <BadgeLabel>{issues.length}</BadgeLabel>
              </Badge>
            </div>
          </ShellStart>
          <ShellEnd>
            <div className="flex items-center gap-2">
              <InputGroup className="w-48 @max-[40rem]/shell:hidden">
                <InputSlot aria-hidden>
                  <IconSearch />
                </InputSlot>
                <Input
                  type="search"
                  aria-label="Search issues"
                  placeholder="Search"
                />
              </InputGroup>
              <Button>
                <ButtonSlot>
                  <IconFilter aria-hidden />
                </ButtonSlot>
                <ButtonLabel>Filter</ButtonLabel>
              </Button>
              <Button $layer="brand">
                <ButtonSlot>
                  <IconPlus aria-hidden />
                </ButtonSlot>
                <ButtonLabel>New</ButtonLabel>
              </Button>
            </div>
          </ShellEnd>
        </ShellMainHeader>
        <ShellMainBody>
          <ShellFull>
            <div className="@container/issues">
              <Table
                aria-labelledby={headingId}
                $borderBlock
                $p={2.5}
                // The table isn't scrollable, so its head sticks to the page,
                // below the main header.
                scroller={<div />}
                $size="sm"
                // The edge cells keep the main gutter, so the text lines up
                // with the toolbar.
                $gutter="var(--shell-gutter)"
              >
                <TableRowGroup
                  group="head"
                  $sticky="top"
                  $lightnessOffset={0.5}
                >
                  <TableRow>
                    <TableCell $fit>
                      <span className="sr-only">Priority</span>
                    </TableCell>
                    <TableCell $fit className="@max-[26rem]/issues:hidden">
                      ID
                    </TableCell>
                    <TableCell $grow>Title</TableCell>
                    <TableCell $fit className="@max-[44rem]/issues:hidden">
                      Labels
                    </TableCell>
                    <TableCell $fit className="@max-[32rem]/issues:hidden">
                      Assignee
                    </TableCell>
                    <TableCell $fit numeric>
                      Updated
                    </TableCell>
                  </TableRow>
                </TableRowGroup>
                {statuses.map((status) => {
                  const rows = issues.filter(
                    (issue) => issue.status === status.name,
                  );
                  if (!rows.length) return null;
                  return (
                    <TableRowGroup key={status.name}>
                      <TableRow $hover={false}>
                        <TableCell
                          header="row"
                          scope="rowgroup"
                          colSpan={6}
                          $lightnessOffset={0.3}
                        >
                          <TableCellFrame>
                            <TableCellSlot aria-hidden>
                              <Text
                                $text={status.text}
                                render={<status.icon aria-hidden />}
                              />
                            </TableCellSlot>
                            <TableCellText>{status.name}</TableCellText>
                            <TableCellText $ink={60} $weight="normal">
                              {rows.length}
                            </TableCellText>
                          </TableCellFrame>
                        </TableCell>
                      </TableRow>
                      {rows.map((issue) => (
                        <IssueRow key={issue.id} issue={issue} />
                      ))}
                    </TableRowGroup>
                  );
                })}
              </Table>
            </div>
          </ShellFull>
        </ShellMainBody>
      </ShellMain>
    </Shell>
  );
}

function IssueRow({ issue }: { issue: Issue }) {
  const priority = priorities[issue.priority];
  return (
    <TableRow>
      <TableCell>
        <TableCellSlot $ink={70}>
          <priority.icon aria-hidden />
          <span className="sr-only">{issue.priority}</span>
        </TableCellSlot>
      </TableCell>
      <TableCell
        $ink={70}
        $font="mono"
        $size="xs"
        $nowrap
        className="@max-[26rem]/issues:hidden"
      >
        {issue.id}
      </TableCell>
      <TableCell header="row" $weight="normal" $truncate>
        <TableCellText
          $truncate
          render={<a href="#" className="hover:underline" />}
        >
          {issue.title}
        </TableCellText>
      </TableCell>
      <TableCell className="@max-[44rem]/issues:hidden">
        <TableCellSlot $kind="box" className="gap-1">
          {issue.labels.map((label) => (
            <Badge key={label} $size={0.75}>
              <BadgeLabel>{label}</BadgeLabel>
            </Badge>
          ))}
        </TableCellSlot>
      </TableCell>
      <TableCell className="@max-[32rem]/issues:hidden">
        <TableCellSlot $kind="box">
          <Avatar $size={6} $layer="brand" aria-label={issue.assignee}>
            {issue.assignee
              .split(" ")
              .map((part) => part[0])
              .join("")}
          </Avatar>
        </TableCellSlot>
      </TableCell>
      <TableCell numeric $ink={70} $nowrap>
        {issue.updated}
      </TableCell>
    </TableRow>
  );
}

const navigationLinks = [
  { title: "Inbox", icon: IconInbox, currentIcon: IconInboxFilled },
  { title: "My issues", icon: IconListCheck, currentIcon: IconListCheckFilled },
  {
    title: "Active issues",
    icon: IconCircleDot,
    currentIcon: IconCircleDotFilled,
    current: true,
  },
  {
    title: "Projects",
    icon: IconLayoutKanban,
    currentIcon: IconLayoutKanbanFilled,
  },
];

const statuses = [
  { name: "In progress", icon: IconCircleDot, text: "warning" },
  { name: "Todo", icon: IconCircle, text: "brand" },
  { name: "Backlog", icon: IconCircleDashed, text: "brand" },
  { name: "Done", icon: IconCircleCheck, text: "success" },
] as const;

const priorities = {
  Urgent: { icon: IconAlertTriangle },
  High: { icon: IconAntennaBars5 },
  Medium: { icon: IconAntennaBars3 },
  Low: { icon: IconAntennaBars2 },
};

interface Issue {
  id: string;
  title: string;
  status: (typeof statuses)[number]["name"];
  priority: keyof typeof priorities;
  labels: string[];
  assignee: string;
  updated: string;
}

const issues: Issue[] = [
  {
    id: "NW-214",
    title: "Checkout fails when the cart has a gift card and a discount code",
    status: "In progress",
    priority: "Urgent",
    labels: ["Bug", "Payments"],
    assignee: "Omar Haddad",
    updated: "12m",
  },
  {
    id: "NW-209",
    title: "Move invoice emails to the new template system",
    status: "In progress",
    priority: "Medium",
    labels: ["Email"],
    assignee: "Priya Nair",
    updated: "1h",
  },
  {
    id: "NW-203",
    title: "Add keyboard shortcuts to the order list",
    status: "In progress",
    priority: "Low",
    labels: ["Feature"],
    assignee: "Maya Rossi",
    updated: "3h",
  },
  {
    id: "NW-221",
    title: "Show the delivery window on the order summary page",
    status: "Todo",
    priority: "High",
    labels: ["Feature", "Orders"],
    assignee: "Jonas Keller",
    updated: "5h",
  },
  {
    id: "NW-219",
    title: "Search ignores accents in customer names",
    status: "Todo",
    priority: "Medium",
    labels: ["Bug"],
    assignee: "Ines Moreau",
    updated: "Yesterday",
  },
  {
    id: "NW-218",
    title: "Export the customer list as CSV",
    status: "Todo",
    priority: "Low",
    labels: ["Feature"],
    assignee: "Kenji Mori",
    updated: "Yesterday",
  },
  {
    id: "NW-217",
    title: "Refunds over $1,000 need a second approval",
    status: "Todo",
    priority: "High",
    labels: ["Payments"],
    assignee: "Omar Haddad",
    updated: "2d",
  },
  {
    id: "NW-188",
    title: "Dark mode for the printable packing slip",
    status: "Backlog",
    priority: "Low",
    labels: ["Design"],
    assignee: "Maya Rossi",
    updated: "1w",
  },
  {
    id: "NW-176",
    title: "Let customers save more than one shipping address",
    status: "Backlog",
    priority: "Medium",
    labels: ["Feature", "Orders"],
    assignee: "Priya Nair",
    updated: "2w",
  },
  {
    id: "NW-201",
    title: "Rate limit the password reset endpoint",
    status: "Done",
    priority: "Urgent",
    labels: ["Security"],
    assignee: "Jonas Keller",
    updated: "4d",
  },
  {
    id: "NW-195",
    title: "Round tax amounts per line instead of per order",
    status: "Done",
    priority: "High",
    labels: ["Payments"],
    assignee: "Ines Moreau",
    updated: "5d",
  },
];
