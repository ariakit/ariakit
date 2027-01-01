/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import type { ReactNode } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const plans = [
  { name: "Solo", price: "$6", facts: ["1 seat", "20 GB"] },
  { name: "Duo", price: "$10", facts: ["2 seats", "50 GB"] },
  { name: "Crew", price: "$24", facts: ["8 seats", "200 GB"] },
];

type Plan = (typeof plans)[number];

function PlanFacts({ price, facts }: Plan) {
  return (
    <>
      <div>
        <p className="text-[1.5em] leading-snug font-semibold">{price}</p>
        <p className="ak-ink-70 text-[0.875em]">a month</p>
      </div>
      {facts.map((fact) => (
        <p key={fact} className="ak-ink-80">
          {fact}
        </p>
      ))}
    </>
  );
}

interface SceneProps {
  children: ReactNode;
}

/**
 * Keeps the three plans beside each other on a phone with a larger font. The
 * size follows the window, because Chrome can stop responding after a resize
 * when it follows a container here.
 */
function Scene({ children }: SceneProps) {
  return (
    <div className="w-full max-w-80 text-[min(0.875rem,4.5vw)]">{children}</div>
  );
}

function PlansInColumns() {
  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p="none"
      className="grid grid-cols-3 divide-x divide-(--ak-edge) shadow-sm"
    >
      {plans.map((plan) => (
        <div key={plan.name} className="grid min-w-0 gap-1 p-[0.85em]">
          <p className="font-medium">{plan.name}</p>
          <PlanFacts {...plan} />
        </div>
      ))}
    </Frame>
  );
}

function getTabId(name: string) {
  return `tab-compare-${name}`;
}

function PlansInTabs() {
  return (
    <Tabs defaultSelectedId={getTabId("Solo")}>
      <TabList aria-label="Plans" $layout="stretch">
        {plans.map(({ name }) => (
          <Tab key={name} id={getTabId(name)}>
            {name}
          </Tab>
        ))}
      </TabList>
      <TabPanels>
        {plans.map((plan) => (
          <TabPanel key={plan.name} tabId={getTabId(plan.name)}>
            <div className="grid gap-1">
              <PlanFacts {...plan} />
            </div>
          </TabPanel>
        ))}
      </TabPanels>
    </Tabs>
  );
}

export default function TabCompareDetail() {
  return (
    <DoDontDrawing
      label="Three plans side by side, and the same plans in tabs"
      do={{
        text: "Show plans side by side. People see every difference at once.",
        children: (
          <Scene>
            <PlansInColumns />
          </Scene>
        ),
      }}
      dont={{
        text: "Put plans in tabs. People see one at a time, and have to remember the others.",
        children: (
          <Scene>
            <PlansInTabs />
          </Scene>
        ),
      }}
    />
  );
}
