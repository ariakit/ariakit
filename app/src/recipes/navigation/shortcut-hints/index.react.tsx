import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import {
  Nav,
  NavDisclosure,
  NavDisclosureButton,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBox,
  IconBoxFilled,
  IconCircleDot,
  IconCircleDotFilled,
  IconCode,
  IconEdit,
  IconFilePencil,
  IconFilePencilFilled,
  IconHelpCircle,
  IconInbox,
  IconInboxFilled,
  IconMap,
  IconMapFilled,
  IconPalette,
  IconRefresh,
  IconSelector,
  IconStack2,
  IconStack2Filled,
} from "@tabler/icons-react";
import {
  ExampleRouter,
  RouterNavIcon,
  RouterNavLink,
} from "../router.react.tsx";

interface Link {
  label: string;
  icon: TablerIcon;
  /** Shows while the link is current. */
  currentIcon?: TablerIcon;
  count?: number;
  shortcut?: string;
}

const personal: Link[] = [
  { label: "Inbox", icon: IconInbox, currentIcon: IconInboxFilled, count: 4 },
  {
    label: "My issues",
    icon: IconCircleDot,
    currentIcon: IconCircleDotFilled,
    shortcut: "M",
  },
  { label: "Drafts", icon: IconFilePencil, currentIcon: IconFilePencilFilled },
];

const workspace: Link[] = [
  { label: "Projects", icon: IconBox, currentIcon: IconBoxFilled },
  { label: "Views", icon: IconStack2, currentIcon: IconStack2Filled },
  { label: "Roadmap", icon: IconMap, currentIcon: IconMapFilled },
];

const teams = [
  { name: "Engineering", icon: IconCode },
  { name: "Design", icon: IconPalette },
];

const teamPages: Link[] = [
  { label: "Issues", icon: IconCircleDot, currentIcon: IconCircleDotFilled },
  { label: "Cycles", icon: IconRefresh },
  { label: "Projects", icon: IconBox, currentIcon: IconBoxFilled },
];

function getPath(...names: string[]) {
  return names
    .map((name) => `/${name.toLowerCase().replaceAll(/\W+/g, "-")}`)
    .join("");
}

function renderLink(link: Link, path = getPath(link.label)) {
  return (
    <RouterNavLink key={path} to={path}>
      <NavSlot>
        <RouterNavIcon
          to={path}
          icon={link.icon}
          currentIcon={link.currentIcon}
        />
      </NavSlot>
      <NavLinkLabel>{link.label}</NavLinkLabel>
      {link.count && (
        <NavSlot $kind="box">
          <Badge $kind="solid" $round>
            {link.count}
          </Badge>
        </NavSlot>
      )}
      {link.shortcut && (
        <NavSlot $kind="text">
          <Kbd>{link.shortcut}</Kbd>
        </NavSlot>
      )}
    </RouterNavLink>
  );
}

export default function Example() {
  return (
    <ExampleRouter initialPath={getPath("Engineering", "Issues")}>
      <Frame
        $lighten={0.5}
        $rounded="2xl"
        $border
        $p={2}
        className="grid w-64 gap-2 text-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <Button
            aria-label="Acme, switch workspace"
            className="min-w-0 flex-1"
          >
            {/*
             * The wider margin brings the label in line with the nav labels.
             */}
            <ButtonSlot $kind="box" $mx="2xl">
              <Avatar $layer="brand">A</Avatar>
            </ButtonSlot>
            <ButtonLabel $grow>Acme</ButtonLabel>
            <ButtonSlot>
              <IconSelector aria-hidden />
            </ButtonSlot>
          </Button>
          <Button aria-label="New issue" $invert>
            <ButtonSlot>
              <IconEdit aria-hidden />
            </ButtonSlot>
          </Button>
        </div>
        <Nav aria-label="Workspace" list={false} $p="none">
          <NavList>{personal.map((link) => renderLink(link))}</NavList>
          <NavGroup>
            <NavGroupLabel>Workspace</NavGroupLabel>
            <NavList>
              {workspace.map((link) =>
                renderLink(link, getPath("Workspace", link.label)),
              )}
            </NavList>
          </NavGroup>
          <NavGroup>
            <NavGroupLabel>Your teams</NavGroupLabel>
            <NavList>
              {teams.map((team) => (
                <NavDisclosure
                  key={team.name}
                  defaultOpen={team.name === "Engineering"}
                  button={
                    <NavDisclosureButton icon={<team.icon aria-hidden />}>
                      {team.name}
                    </NavDisclosureButton>
                  }
                >
                  <NavList>
                    {teamPages.map((link) =>
                      renderLink(link, getPath(team.name, link.label)),
                    )}
                  </NavList>
                </NavDisclosure>
              ))}
            </NavList>
          </NavGroup>
        </Nav>
        <Separator $line="solid" $edgeWeight="normal" $my={0} />
        <Nav aria-label="Support" $p="none">
          <NavLink href="#help">
            <NavSlot>
              <IconHelpCircle aria-hidden />
            </NavSlot>
            <NavLinkLabel>Help and feedback</NavLinkLabel>
          </NavLink>
        </Nav>
      </Frame>
    </ExampleRouter>
  );
}
