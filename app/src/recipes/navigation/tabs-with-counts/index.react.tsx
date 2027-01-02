import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  Nav,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  SkeletonBox,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import {
  IconBook2,
  IconCircleDot,
  IconCircleDotFilled,
  IconFileCode,
  IconFileCodeFilled,
  IconGitPullRequest,
  IconPlayerPlay,
  IconPlayerPlayFilled,
  IconSettings,
  IconSettingsFilled,
} from "@tabler/icons-react";
import {
  ExampleRouter,
  RouterNavIcon,
  RouterNavLink,
} from "../router.react.tsx";

const tabs = [
  {
    label: "Code",
    path: "/code",
    icon: IconFileCode,
    currentIcon: IconFileCodeFilled,
  },
  {
    label: "Issues",
    path: "/issues",
    icon: IconCircleDot,
    currentIcon: IconCircleDotFilled,
    count: 128,
  },
  {
    label: "Pull requests",
    path: "/pull-requests",
    icon: IconGitPullRequest,
    count: 14,
  },
  {
    label: "Actions",
    path: "/actions",
    icon: IconPlayerPlay,
    currentIcon: IconPlayerPlayFilled,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: IconSettings,
    currentIcon: IconSettingsFilled,
  },
];

function Repository() {
  return (
    <Frame
      $lighten={0.5}
      $rounded="2xl"
      $border
      $p="none"
      $orientation="vertical"
      className="grid w-3xl max-w-full overflow-clip"
    >
      {/* The header covers the top of the card, so the tabs stay concentric
          with its corners. */}
      <Frame $cover $p={2} className="grid border-b">
        <span className="flex items-center gap-2 px-2 pt-1">
          <IconBook2 className="ak-ink-70 size-4" aria-hidden />
          <span>acme</span>
          <span className="ak-ink-60">/</span>
          <span className="font-semibold">web-app</span>
          <Badge $darken={0.5}>
            <BadgeLabel>Public</BadgeLabel>
          </Badge>
        </span>
        {/* Cover the header padding to scroll edge to edge. The current tab's
            bar sits on the divider, so it needs no surface. Keep the scroll
            buttons round. */}
        <Nav
          aria-label="Repository"
          $layout="horizontal"
          $cover
          bar
          previousButton={{ $forceRounded: true }}
          nextButton={{ $forceRounded: true }}
        >
          {tabs.map((tab) => (
            <RouterNavLink key={tab.label} to={tab.path} $selectedPush={false}>
              <NavSlot>
                <RouterNavIcon
                  to={tab.path}
                  icon={tab.icon}
                  currentIcon={tab.currentIcon}
                />
              </NavSlot>
              {/* Reserve the heavier label's width so switching tabs doesn't
                  resize them. */}
              <NavLinkLabel text={tab.label} />
              {tab.count && (
                <NavSlot $kind="box">
                  <Badge $kind="solid" $layer $darken={1}>
                    {tab.count}
                  </Badge>
                </NavSlot>
              )}
            </RouterNavLink>
          ))}
          {/* The current tab has no surface of its own, so the glider moves
              only the hover surface between the tabs. */}
          <Glider $hover />
        </Nav>
      </Frame>
      <Frame
        render={<ul />}
        aria-hidden
        $cover
        $darken={0.5}
        $p={5}
        className="grid gap-3"
      >
        {["w-1/4", "w-1/3", "w-1/5", "w-2/5", "w-1/4"].map((width, index) => (
          <li key={index} className="flex items-center gap-3">
            <SkeletonBox $rounded="xs" className="size-4 shrink-0" />
            <SkeletonLine $weight="medium" className={width} />
            <SkeletonLine $weight="light" className="ms-auto w-16" />
          </li>
        ))}
      </Frame>
    </Frame>
  );
}

export default function Example() {
  return (
    <ExampleRouter initialPath="/code">
      <Repository />
    </ExampleRouter>
  );
}
