/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { IconCloud, IconHeadset, IconUsers } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const plans = [
  { name: "Solo", price: "$6", seats: "1 seat", space: "20 GB", help: "Email" },
  { name: "Duo", price: "$10", seats: "2 seats", space: "50 GB", help: "Chat" },
  {
    name: "Crew",
    price: "$24",
    seats: "8 seats",
    space: "200 GB",
    help: "Phone",
  },
];

interface PlanProps {
  plan: (typeof plans)[number];
  chosen: string;
  setChosen: (name: string) => void;
  /** The name of the plan, when nothing around the plan says it. */
  title?: ReactNode;
}

/**
 * A plan with its facts and its button below its price. Where three columns
 * don't fit, each plan is a lower box, with the button beside the price and the
 * facts in a row. With large text on a phone, the button goes below them.
 */
function Plan({ plan, chosen, setChosen, title }: PlanProps) {
  const isChosen = plan.name === chosen;
  const facts = [
    { text: plan.seats, icon: <IconUsers /> },
    { text: plan.space, icon: <IconCloud /> },
    { text: plan.help, icon: <IconHeadset /> },
  ];
  return (
    <div className="grid items-center gap-3 @[13rem]/plans:grid-cols-[minmax(0,1fr)_auto] @[20rem]/plans:grid-cols-1 @[20rem]/plans:gap-4">
      <div>
        {title}
        <p className="flex items-baseline gap-1">
          <span className="text-2xl font-semibold tabular-nums">
            {plan.price}
          </span>
          <span className="ak-ink-70">/mo</span>
        </p>
      </div>
      <ul className="col-span-full flex flex-wrap gap-x-3 gap-y-1 @[20rem]/plans:grid @[20rem]/plans:gap-1.5">
        {facts.map(({ text, icon }) => (
          <li
            key={text}
            className="flex items-center gap-1 whitespace-nowrap @[20rem]/plans:gap-1.5"
          >
            <span aria-hidden className="ak-ink-60 flex-none *:size-4">
              {icon}
            </span>
            {text}
          </li>
        ))}
      </ul>
      <Button
        $layer={isChosen ? "brand" : undefined}
        $lightnessPush={!isChosen}
        onClick={() => setChosen(plan.name)}
        className="@[13rem]/plans:col-start-2 @[13rem]/plans:row-start-1 @[20rem]/plans:col-start-1 @[20rem]/plans:row-start-3"
      >
        {isChosen ? "Chosen" : "Choose"}
        <span className="sr-only"> {plan.name}</span>
      </Button>
    </div>
  );
}

/** The room for the plans, which sets the layout of each one. */
function Plans({ children }: { children: ReactNode }) {
  return (
    <div className="@container/plans w-full max-w-112 text-sm">{children}</div>
  );
}

function PlansTogether() {
  const [chosen, setChosen] = useState("Duo");
  return (
    <Plans>
      <div className="grid gap-2 @[20rem]/plans:grid-cols-3">
        {plans.map((plan) => (
          <Frame
            key={plan.name}
            $lighten
            $border
            $rounded="xl"
            $p={3}
            className="min-w-0 shadow-sm"
          >
            <Plan
              plan={plan}
              chosen={chosen}
              setChosen={setChosen}
              title={<p className="font-medium">{plan.name}</p>}
            />
          </Frame>
        ))}
      </div>
    </Plans>
  );
}

function getTabId(name: string) {
  return `tab-compare-${name}`;
}

function PlansInTabs() {
  const [chosen, setChosen] = useState("Duo");
  return (
    <Plans>
      <Tabs defaultSelectedId={getTabId("Duo")}>
        <TabList aria-label="Plans" $layout="stretch">
          {plans.map(({ name }) => (
            <Tab key={name} id={getTabId(name)} $px="sm">
              {name}
            </Tab>
          ))}
        </TabList>
        <TabPanels>
          {plans.map((plan) => (
            <TabPanel key={plan.name} tabId={getTabId(plan.name)}>
              <Plan plan={plan} chosen={chosen} setChosen={setChosen} />
            </TabPanel>
          ))}
        </TabPanels>
      </Tabs>
    </Plans>
  );
}

export default function TabCompareSpread() {
  return (
    <DoDontDrawing
      full
      label="Three plans together, and the same plans in tabs"
      do={{
        text: "Show the plans together. People see every difference at once.",
        children: <PlansTogether />,
      }}
      dont={{
        text: "Put plans in tabs. People see one at a time, and have to remember the others.",
        children: <PlansInTabs />,
      }}
    />
  );
}
