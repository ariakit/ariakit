import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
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
import { IconUserPlus } from "@tabler/icons-react";
import { useId } from "react";

// A heading outside the table names it. The first cell of each row is the row
// header, so screen readers announce the person with each cell.
export default function Example() {
  const headingId = useId();
  return (
    <div className="grid w-4xl max-w-full gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Heading id={headingId} $level={4}>
            Members
          </Heading>
          <Text $size="sm" $ink={70} render={<p />}>
            {members.length} people have access to this workspace.
          </Text>
        </div>
        <Button $layer="brand">
          <ButtonSlot>
            <IconUserPlus aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Invite</ButtonLabel>
        </Button>
      </div>
      <Table
        aria-labelledby={headingId}
        $borderInline={false}
        container={{ $border: true }}
      >
        <TableRowGroup group="head">
          <TableRow>
            <TableCell $grow>Member</TableCell>
            <TableCell>Role</TableCell>
            <TableCell>Status</TableCell>
            <TableCell numeric>Projects</TableCell>
            <TableCell $fit>Last active</TableCell>
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {members.map((member) => (
            <TableRow key={member.email}>
              <TableCell header="row">
                <TableCellFrame>
                  {/* The avatar spans the name and the email. */}
                  <TableCellSlot $kind="box" $size="md" $rowSpan={2}>
                    <Avatar $size={8} $layer={member.color}>
                      {getInitials(member.name)}
                    </Avatar>
                  </TableCellSlot>
                  <TableCellContent>
                    <TableCellText $weight="medium">
                      {member.name}
                    </TableCellText>
                    <TableCellText $size="sm" $ink={70} $weight="normal">
                      {member.email}
                    </TableCellText>
                  </TableCellContent>
                </TableCellFrame>
              </TableCell>
              <TableCell>{member.role}</TableCell>
              <TableCell>
                <TableCellSlot $kind="box">
                  <Badge $layer={statusLayers[member.status]}>
                    <BadgeLabel>{member.status}</BadgeLabel>
                  </Badge>
                </TableCellSlot>
              </TableCell>
              <TableCell numeric>{member.projects}</TableCell>
              <TableCell $ink={70} $nowrap>
                {member.lastActive}
              </TableCell>
            </TableRow>
          ))}
        </TableRowGroup>
      </Table>
    </div>
  );
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("");
}

// Only a status that people have to act on has a color, so it stands out.
const statusLayers = {
  Active: undefined,
  Invited: undefined,
  Suspended: "danger",
} as const;

interface Member {
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Member" | "Viewer";
  status: keyof typeof statusLayers;
  projects: number;
  lastActive: string;
  color: "brand" | "success" | "warning" | "danger";
}

const members: Member[] = [
  {
    name: "Maya Rossi",
    email: "maya@example.com",
    role: "Owner",
    status: "Active",
    projects: 12,
    lastActive: "Just now",
    color: "brand",
  },
  {
    name: "Omar Haddad",
    email: "omar@example.com",
    role: "Admin",
    status: "Active",
    projects: 8,
    lastActive: "2 hours ago",
    color: "success",
  },
  {
    name: "Priya Nair",
    email: "priya@example.com",
    role: "Member",
    status: "Active",
    projects: 5,
    lastActive: "Yesterday",
    color: "warning",
  },
  {
    name: "Jonas Keller",
    email: "jonas@example.com",
    role: "Member",
    status: "Invited",
    projects: 0,
    lastActive: "Never",
    color: "brand",
  },
  {
    name: "Ines Moreau",
    email: "ines@example.com",
    role: "Viewer",
    status: "Active",
    projects: 3,
    lastActive: "3 days ago",
    color: "danger",
  },
  {
    name: "Kenji Mori",
    email: "kenji@example.com",
    role: "Member",
    status: "Suspended",
    projects: 2,
    lastActive: "Sep 14",
    color: "success",
  },
];
