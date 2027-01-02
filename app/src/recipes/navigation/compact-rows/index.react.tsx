import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBell,
  IconBellFilled,
  IconBolt,
  IconBoltFilled,
  IconCreditCard,
  IconCreditCardFilled,
  IconKey,
  IconKeyFilled,
  IconMessageLanguage,
  IconMessageLanguageFilled,
  IconPalette,
  IconPaletteFilled,
  IconPuzzle,
  IconPuzzleFilled,
  IconShieldCheck,
  IconShieldCheckFilled,
  IconUser,
  IconUserFilled,
  IconUserSquareRounded,
  IconUserSquareRoundedFilled,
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
}

const groups: { label: string; links: Link[] }[] = [
  {
    label: "Account",
    links: [
      { label: "Profile", icon: IconUser, currentIcon: IconUserFilled },
      {
        label: "Appearance",
        icon: IconPalette,
        currentIcon: IconPaletteFilled,
      },
      {
        label: "Language",
        icon: IconMessageLanguage,
        currentIcon: IconMessageLanguageFilled,
      },
      { label: "Notifications", icon: IconBell, currentIcon: IconBellFilled },
    ],
  },
  {
    label: "Workspace",
    links: [
      {
        label: "Members",
        icon: IconUserSquareRounded,
        currentIcon: IconUserSquareRoundedFilled,
      },
      {
        label: "Billing",
        icon: IconCreditCard,
        currentIcon: IconCreditCardFilled,
      },
      {
        label: "Security",
        icon: IconShieldCheck,
        currentIcon: IconShieldCheckFilled,
      },
    ],
  },
  {
    label: "Developers",
    links: [
      { label: "API keys", icon: IconKey, currentIcon: IconKeyFilled },
      { label: "Webhooks", icon: IconBolt, currentIcon: IconBoltFilled },
      {
        label: "Integrations",
        icon: IconPuzzle,
        currentIcon: IconPuzzleFilled,
      },
    ],
  },
];

function getPath(title: string) {
  return `/${title.toLowerCase().replaceAll(" ", "-")}`;
}

export default function Example() {
  return (
    <ExampleRouter initialPath={getPath("Appearance")}>
      <Frame
        $lighten={0.5}
        $rounded="2xl"
        $border
        $p={2}
        className="w-64 text-sm"
      >
        {/* The item padding sets the padding of every link, and the group
            labels follow it. */}
        <Nav
          aria-label="Settings"
          list={false}
          $itemPadding={1}
          $gap={0.5}
          $groupGap={3}
          $cover
        >
          {groups.map((group) => (
            <NavGroup key={group.label}>
              <NavGroupLabel>{group.label}</NavGroupLabel>
              <NavList>
                {group.links.map((link) => (
                  <RouterNavLink key={link.label} to={getPath(link.label)}>
                    <NavSlot>
                      <RouterNavIcon
                        to={getPath(link.label)}
                        icon={link.icon}
                        currentIcon={link.currentIcon}
                      />
                    </NavSlot>
                    <NavLinkLabel>{link.label}</NavLinkLabel>
                  </RouterNavLink>
                ))}
              </NavList>
            </NavGroup>
          ))}
        </Nav>
      </Frame>
    </ExampleRouter>
  );
}
