import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Nav,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  IconCalendarMonth,
  IconCalendarMonthFilled,
  IconChartPie,
  IconChartPieFilled,
  IconFileText,
  IconFileTextFilled,
  IconLayoutDashboard,
  IconLayoutDashboardFilled,
  IconLayoutKanban,
  IconLayoutKanbanFilled,
} from "@tabler/icons-react";
import { useLocation } from "react-router";
import { ExampleRouter, RouterNavLink } from "../router.react.tsx";

const links = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: IconLayoutDashboard,
    currentIcon: IconLayoutDashboardFilled,
  },
  {
    label: "Projects",
    path: "/projects",
    icon: IconLayoutKanban,
    currentIcon: IconLayoutKanbanFilled,
    count: 12,
  },
  {
    label: "Calendar",
    path: "/calendar",
    icon: IconCalendarMonth,
    currentIcon: IconCalendarMonthFilled,
  },
  {
    label: "Documents",
    path: "/documents",
    icon: IconFileText,
    currentIcon: IconFileTextFilled,
  },
  {
    label: "Analytics",
    path: "/analytics",
    icon: IconChartPie,
    currentIcon: IconChartPieFilled,
  },
];

function WorkspaceNav() {
  const { pathname } = useLocation();
  return (
    // The bar still marks the current link in high contrast, where its surface
    // blends into the page.
    <Nav
      aria-label="Workspace"
      bar={{ $offset: "inset", $layer: "brand" }}
      $p={2}
      className="w-60"
    >
      {links.map((link) => {
        const isCurrent = pathname === link.path;
        return (
          <RouterNavLink
            key={link.label}
            to={link.path}
            $selectedPush={false}
            $layer={isCurrent ? "brand" : undefined}
            $mix={isCurrent ? 10 : undefined}
            $text={isCurrent ? "brand" : undefined}
          >
            <NavSlot>
              {isCurrent ? (
                <link.currentIcon aria-hidden />
              ) : (
                <link.icon aria-hidden />
              )}
            </NavSlot>
            <NavLinkLabel
              $text={isCurrent ? "brand" : undefined}
              $textPush={isCurrent ? 20 : undefined}
            >
              {link.label}
            </NavLinkLabel>
            {link.count && (
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>
                  {link.count}
                </Badge>
              </NavSlot>
            )}
          </RouterNavLink>
        );
      })}
    </Nav>
  );
}

export default function Example() {
  return (
    <ExampleRouter initialPath="/projects">
      <WorkspaceNav />
    </ExampleRouter>
  );
}
