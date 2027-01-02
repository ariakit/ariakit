import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Nav,
  NavLinkDescription,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  IconChartPie,
  IconChartPieFilled,
  IconHome,
  IconHomeFilled,
  IconInbox,
  IconInboxFilled,
  IconSettings,
  IconSettingsFilled,
  IconUserSquareRounded,
  IconUserSquareRoundedFilled,
} from "@tabler/icons-react";
import {
  ExampleRouter,
  RouterNavIcon,
  RouterNavLink,
} from "./router.react.tsx";

const links = [
  { label: "Home", path: "/home", icon: IconHome, currentIcon: IconHomeFilled },
  {
    label: "Inbox",
    path: "/inbox",
    icon: IconInbox,
    currentIcon: IconInboxFilled,
    count: 3,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: IconChartPie,
    currentIcon: IconChartPieFilled,
  },
  {
    label: "Team",
    path: "/team",
    icon: IconUserSquareRounded,
    currentIcon: IconUserSquareRoundedFilled,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: IconSettings,
    currentIcon: IconSettingsFilled,
  },
];

export default function Example() {
  return (
    <ExampleRouter initialPath="/home">
      <Nav aria-label="Main" className="w-56">
        {links.map((link) => (
          <RouterNavLink key={link.label} to={link.path}>
            {/* The floating badge precedes the label, so use a hidden
                description to announce the count after the label. */}
            <NavSlot className="relative">
              <RouterNavIcon
                to={link.path}
                icon={link.icon}
                currentIcon={link.currentIcon}
              />
              {link.count && (
                <NavSlot $kind="box" $floating aria-hidden>
                  <Badge $kind="solid" $round>
                    {link.count}
                  </Badge>
                </NavSlot>
              )}
            </NavSlot>
            <NavLinkLabel>{link.label}</NavLinkLabel>
            {link.count && (
              <NavLinkDescription className="sr-only">
                {link.count} unread
              </NavLinkDescription>
            )}
          </RouterNavLink>
        ))}
      </Nav>
    </ExampleRouter>
  );
}
