import {
  Heading,
  HeadingDescription,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Nav } from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  SkeletonBox,
  SkeletonLine,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import { useLocation } from "react-router";
import { ExampleRouter, RouterNavLink } from "../router.react.tsx";

const sections = [
  "General",
  "Members",
  "Billing",
  "Notifications",
  "Security",
  "Integrations",
];

function getPath(section: string) {
  return `/${section.toLowerCase()}`;
}

function Settings() {
  const { pathname } = useLocation();
  const current = sections.find((section) => pathname === getPath(section));
  return (
    <HeadingLevel level={2}>
      <div className="grid w-3xl max-w-full gap-6">
        <Prose>
          <Heading $level={3}>Workspace settings</Heading>
          <HeadingDescription>
            Manage the details, the members, and the plan of your workspace.
          </HeadingDescription>
        </Prose>
        {/* The divider draws the line under the tabs, and the bar of the
            current tab covers it. The bar and the heavier label mark the
            current tab, so it needs no surface of its own. */}
        <Nav aria-label="Settings" $layout="horizontal" $divider bar>
          {sections.map((section) => (
            <RouterNavLink
              key={section}
              to={getPath(section)}
              text={section}
              $selectedPush={false}
            />
          ))}
        </Nav>
        <HeadingLevel>
          <section aria-labelledby="settings-section" className="grid gap-4">
            <Heading id="settings-section" $level={5}>
              {current}
            </Heading>
            <div aria-hidden className="grid gap-4">
              {["w-1/3", "w-1/2", "w-2/5"].map((width, index) => (
                <div key={index} className="grid gap-2">
                  <SkeletonLine $weight="medium" className="w-24" />
                  <SkeletonBox $rounded="lg" className={`h-9 ${width}`} />
                </div>
              ))}
            </div>
          </section>
        </HeadingLevel>
      </div>
    </HeadingLevel>
  );
}

export default function Example() {
  return (
    <ExampleRouter initialPath="/general">
      <Settings />
    </ExampleRouter>
  );
}
